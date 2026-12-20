import os
import pg8000
from dotenv import load_dotenv

load_dotenv()

def get_db_connection():
    return pg8000.connect(
        host=os.getenv("DB_HOST", "127.0.0.1"),
        port=int(os.getenv("DB_PORT", "5432")),
        database=os.getenv("DB_NAME", "ai_news_db"),
        user=os.getenv("DB_USER", "news_admin"),
        password=os.getenv("DB_PASSWORD")
    )
