"""
Migration script: adds the source_link column to listing_master.
Run once after deploying the new schema.
"""
import os
from sqlalchemy import create_engine, text
from dotenv import load_dotenv

load_dotenv()

DB_URL = os.getenv("DATABASE_URL")
if not DB_URL:
    print("DATABASE_URL not set")
    exit(1)

engine = create_engine(DB_URL)

with engine.connect() as conn:
    try:
        conn.execute(text("ALTER TABLE listing_master ADD COLUMN source_link TEXT AFTER source"))
        conn.commit()
        print("Successfully added source_link column to listing_master table")
    except Exception as e:
        if "Duplicate column name" in str(e):
            print("source_link column already exists")
        else:
            print(f"Error adding column: {e}")
