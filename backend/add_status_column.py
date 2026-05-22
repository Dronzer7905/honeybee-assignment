"""Migration: adds status column to listing_master for lead tracking."""
import os
from sqlalchemy import create_engine, text
from dotenv import load_dotenv

load_dotenv()
DB_URL = os.getenv("DATABASE_URL")
if not DB_URL:
    print("DATABASE_URL not set"); exit(1)

engine = create_engine(DB_URL)
with engine.connect() as conn:
    try:
        conn.execute(text("ALTER TABLE listing_master ADD COLUMN status VARCHAR(30) DEFAULT 'New' AFTER source_link"))
        conn.commit()
        print("Successfully added status column")
    except Exception as e:
        if "Duplicate column name" in str(e):
            print("status column already exists")
        else:
            print(f"Error: {e}")
