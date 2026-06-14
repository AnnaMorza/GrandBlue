from fastapi import FastAPI, UploadFile, File, Response
import uvicorn
from PIL import Image, ImageEnhance, ImageOps
import io

app = FastAPI(title="Mock ML Backend")

def apply_instagram_filter(image_bytes: bytes) -> bytes:
    image = Image.open(io.BytesIO(image_bytes))
    original_format = image.format if image.format else "JPEG"
    
    if image.mode != "RGB":
        image = image.convert("RGB")
    
    contrast = ImageEnhance.Contrast(image)
    image = contrast.enhance(1.3)
    
    r, g, b = image.split()
    
    r = r.point(lambda i: i * 0.9)
    g = g.point(lambda i: i * 0.7)
    b = b.point(lambda i: i * 0.5)
    
    filtered_image = Image.merge("RGB", (r, g, b))
    
    output_bytes_io = io.BytesIO()
    filtered_image.save(output_bytes_io, format=original_format)
    
    return output_bytes_io.getvalue()

@app.post("/process-image")
async def process_image(file: UploadFile = File(...)):
    image_bytes = await file.read()
    processed_bytes = apply_instagram_filter(image_bytes)
    return Response(content=processed_bytes, media_type=file.content_type)

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8081)
