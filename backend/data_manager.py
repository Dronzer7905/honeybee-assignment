"""
Data utility for managing cache and mock data generation.
"""

import json
import os
import random
import requests
from dotenv import load_dotenv

load_dotenv()

CACHE_FILE = "temp_scraped_data.json"
API_URL = os.getenv("API_URL", "http://localhost:8000/insert-bulk")
API_KEY = os.getenv("API_KEY", "honeybee_secure_token_2024")


def load_cache():
    """try to load whatever we have in the json cache"""
    if not os.path.exists(CACHE_FILE):
        return None
    try:
        with open(CACHE_FILE, 'r', encoding='utf-8') as f:
            data = json.load(f)
        print(f"loaded {len(data)} listings from cache")
        return data
    except Exception as e:
        print(f"couldn't read cache: {e}")
        return None


def send_to_backend(data):
    """push a list of listings to the backend api"""
    if not data:
        print("nothing to send")
        return False

    headers = {"X-API-Key": API_KEY, "Content-Type": "application/json"}

    # send in batches of 100
    for i in range(0, len(data), 100):
        batch = data[i:i+100]
        try:
            r = requests.post(API_URL, json=batch, headers=headers, timeout=30)
            if r.status_code == 200:
                result = r.json()
                print(f"  batch {i//100 + 1}: inserted {result.get('inserted', 0)}, skipped {result.get('skipped', 0)}")
            else:
                print(f"  batch {i//100 + 1} failed: {r.status_code} - {r.text[:100]}")
        except Exception as e:
            print(f"  batch {i//100 + 1} error: {e}")

    print("done pushing to backend")
    return True


if __name__ == "__main__":
    print("\n" + "="*50)
    print("HONEYBEE DATA MANAGER")
    print("="*50)

    cached = load_cache()

    if cached:
        print(f"\ncache found with {len(cached)} listings")
        choice = input("send to backend? (y/n): ").strip().lower()
        if choice == 'y':
            send_to_backend(cached)
    else:
        print("\nno temp_scraped_data.json found. run scraper first or place your data there.")
