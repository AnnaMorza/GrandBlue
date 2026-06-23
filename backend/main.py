import io
import os
import time
import secrets
import bcrypt
import httpx
import uvicorn
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Optional, AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Depends, HTTPException, status, Response, Request, UploadFile, File
from fastapi.responses import StreamingResponse
from fastapi.security import APIKeyCookie
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import Field, Relationship, SQLModel, select
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.orm import sessionmaker
from env import db_url, ml_url

engine = create_async_engine(db_url, echo=False, future=True)
async_session_maker = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

async def get_session() -> AsyncGenerator[AsyncSession, None]:
    async with async_session_maker() as session:
        yield session

@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)
    yield

app = FastAPI(title="Image Processing Backend", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5500", "http://localhost:5500", "http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class UserBase(SQLModel):
    username: str = Field(unique=True, index=True, nullable=False)
    email: str = Field(unique=True, nullable=False)

class User(UserBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    hashed_password: str = Field(nullable=False)
    sessions: list["UserSession"] = Relationship(back_populates="user", cascade_delete=True)

class UserSession(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    session_token: str = Field(unique=True, index=True, default_factory=lambda: secrets.token_urlsafe(32))
    expires_at: datetime = Field(nullable=False)
    user_id: int = Field(foreign_key="user.id", nullable=False)
    user: User = Relationship(back_populates="sessions")

    @property
    def is_expired(self) -> bool:
        return datetime.now(timezone.utc) >= self.expires_at.replace(tzinfo=timezone.utc)

class UserCreate(UserBase):
    password: str

class UserLogin(SQLModel):
    username: str
    password: str

class UserResponse(UserBase):
    id: int

COOKIE_NAME = "session_token"
cookie_scheme = APIKeyCookie(name=COOKIE_NAME, auto_error=False)

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))

async def get_current_user(
    cookie_value: Optional[str] = Depends(cookie_scheme),
    session: AsyncSession = Depends(get_session)
) -> User:
    if not cookie_value:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated.")
    
    statement = select(UserSession).where(UserSession.session_token == cookie_value)
    result = await session.execute(statement)
    user_session = result.scalars().first()
    
    if not user_session or user_session.is_expired:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session invalid or expired.")
        
    user_statement = select(User).where(User.id == user_session.user_id)
    user_result = await session.execute(user_statement)
    return user_result.scalars().first()

RATE_LIMIT_STORE = defaultdict(list)

async def rate_limiter(request: Request, session: AsyncSession = Depends(get_session)):
    user = None
    cookie_value = request.cookies.get(COOKIE_NAME)
    
    if cookie_value:
        session_stmt = select(UserSession).where(UserSession.session_token == cookie_value)
        session_res = await session.execute(session_stmt)
        user_session = session_res.scalars().first()
        if user_session and not user_session.is_expired:
            user_stmt = select(User).where(User.id == user_session.user_id)
            user_res = await session.execute(user_stmt)
            user = user_res.scalars().first()

    now = time.time()
    time_window = 60

    if user:
        identifier = f"user_{user.id}"
        max_requests = 60
    else:
        client_ip = request.client.host if request.client else "unknown"
        identifier = f"anon_{client_ip}"
        max_requests = 5

    RATE_LIMIT_STORE[identifier] = [t for t in RATE_LIMIT_STORE[identifier] if now - t < time_window]

    if len(RATE_LIMIT_STORE[identifier]) >= max_requests:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Rate limit exceeded. Registered accounts receive expanded runtime allotments."
        )

    RATE_LIMIT_STORE[identifier].append(now)
    return user

@app.post("/auth/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def register(user_data: UserCreate, session: AsyncSession = Depends(get_session)):
    statement = select(User).where((User.username == user_data.username) | (User.email == user_data.email))
    result = await session.execute(statement)
    if result.scalars().first():
        raise HTTPException(status_code=400, detail="Username or Email already registered")

    new_user = User(
        username=user_data.username,
        email=user_data.email,
        hashed_password=hash_password(user_data.password)
    )
    session.add(new_user)
    await session.commit()
    await session.refresh(new_user)
    return new_user

@app.post("/auth/login")
async def login(response: Response, login_data: UserLogin, session: AsyncSession = Depends(get_session)):
    statement = select(User).where(User.username == login_data.username)
    result = await session.execute(statement)
    user = result.scalars().first()

    if not user or not verify_password(login_data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Incorrect credentials")

    expiration = datetime.utcnow() + timedelta(days=1)
    db_session = UserSession(user_id=user.id, expires_at=expiration)
    
    session.add(db_session)
    await session.commit()

    # Note: secure=False allows local environment cookies over non-https localhost links
    response.set_cookie(
        key=COOKIE_NAME,
        value=db_session.session_token,
        httponly=True,
        samesite="lax",
        secure=False
    )
    return {"message": "Login successful"}

@app.post("/auth/logout")
async def logout(response: Response, cookie_value: Optional[str] = Depends(cookie_scheme), session: AsyncSession = Depends(get_session)):
    if cookie_value:
        statement = select(UserSession).where(UserSession.session_token == cookie_value)
        result = await session.execute(statement)
        db_session = result.scalars().first()
        if db_session:
            await session.delete(db_session)
            await session.commit()

    response.delete_cookie(key=COOKIE_NAME)
    return {"message": "Logged out successfully"}

@app.get("/users/profile", response_model=UserResponse)
async def get_profile(current_user: User = Depends(get_current_user)):
    return current_user

@app.post("/image/process")
async def process_image(
    file: UploadFile = File(...),
    current_user: Optional[User] = Depends(rate_limiter)
):
    file_bytes = await file.read()
    
    async with httpx.AsyncClient() as client:
        try:
            files = {"file": (file.filename, file_bytes, file.content_type)}
            ml_response = await client.post(ml_url, files=files, timeout=45.0)
            
            if ml_response.status_code != 200:
                raise HTTPException(
                    status_code=status.HTTP_502_BAD_GATEWAY, 
                    detail="The processing microservice returned an invalid response status."
                )
            
            return StreamingResponse(
                io.BytesIO(ml_response.content), 
                media_type=ml_response.headers.get("content-type", "image/jpeg")
            )
            
        except httpx.RequestError:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE, 
                detail="Machine learning computation cluster offline or unreachable."
            )

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8080)
