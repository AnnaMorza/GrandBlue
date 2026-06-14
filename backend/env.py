from dotenv import load_dotenv
import os
import stat
load_dotenv()

db_url = os.getenv("DB_URL")
ml_url = os.getenv("ML_URL")
