# main.py
# Honeybee API: Backend services for the business listing dashboard

from typing import List
from fastapi import FastAPI, Depends, Query, Request, Header, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from dotenv import load_dotenv
import models, schemas
from database import SessionLocal, engine, get_db
import json, io, csv, os, subprocess

load_dotenv()

from contextlib import asynccontextmanager

# rate limiter — keeps people from hammering the scrape endpoint
limiter = Limiter(key_func=get_remote_address)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # auto-create tables on startup if they dont exist
    models.Base.metadata.create_all(bind=engine)
    yield
    # shutdown logic here if needed

app = FastAPI(title="Honeybee Business Listings API", version="1.0", lifespan=lifespan)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# only let our react frontend through
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# api key for protected routes — loaded from .env
API_KEY = os.getenv("API_KEY", "honeybee_secure_token_2024")

async def verify_api_key(x_api_key: str = Header(...)):
    """reject requests that dont have the right api key"""
    if not API_KEY or x_api_key != API_KEY:
        raise HTTPException(status_code=403, detail="Invalid API Key")


# ─── routes ───────────────────────────────────────────────

@app.get("/")
def root():
    return {"message": "Honeybee API is running", "docs": "/docs"}


@app.post("/scrape", dependencies=[Depends(verify_api_key)])
@limiter.limit("5/minute")
async def trigger_scrape(request: Request, background_tasks: BackgroundTasks):
    """kicks off the scraper in the background — doesn't block the response"""
    def run_scraper():
        try:
            script = os.path.join(os.path.dirname(__file__), "scrapper-scripts-v2.py")
            subprocess.run(["python", script], check=True)
        except Exception as e:
            print(f"scraper failed: {e}")

    background_tasks.add_task(run_scraper)
    return {"status": "started", "message": "Scraper running in background"}


@app.post("/sync-cache", dependencies=[Depends(verify_api_key)])
def sync_cache(db: Session = Depends(get_db)):
    """reads the local json cache and pushes any new entries into mysql"""
    cache_path = os.path.join(os.path.dirname(__file__), "temp_scraped_data.json")
    if not os.path.exists(cache_path):
        return {"status": "error", "message": "No cache file found — run scraper first"}

    try:
        with open(cache_path, "r", encoding="utf-8") as f:
            data = json.load(f)

        inserted = 0
        skipped = 0
        for item in data:
            # check if this business already exists by name+phone
            exists = db.query(models.ListingMaster).filter(
                models.ListingMaster.business_name == item.get("business_name"),
                models.ListingMaster.phone == item.get("phone")
            ).first()

            if not exists:
                db.add(models.ListingMaster(**item))
                inserted += 1
            else:
                skipped += 1

        db.commit()
        return {"status": "success", "inserted": inserted, "skipped": skipped}
    except Exception as e:
        db.rollback()
        return {"status": "error", "message": str(e)}


@app.get("/export")
def export_csv(db: Session = Depends(get_db)):
    """dump everything to a csv file for download"""
    listings = db.query(models.ListingMaster).all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["ID", "Business Name", "Category", "City", "Address", "Phone", "Source", "Created At"])

    for row in listings:
        writer.writerow([
            row.id, row.business_name, row.category,
            row.city, row.address, row.phone,
            row.source, row.created_at
        ])

    output.seek(0)
    return StreamingResponse(
        output,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=honeybee_listings.csv"}
    )


@app.get("/listings", response_model=List[schemas.Listing])
def get_listings(
    skip: int = 0,
    limit: int = 10,
    search: str = Query(None),
    category: str = Query(None),
    city: str = Query(None),
    db: Session = Depends(get_db)
):
    """paginated listing fetch — supports search and filter params"""
    q = db.query(models.ListingMaster)

    if search:
        q = q.filter(models.ListingMaster.business_name.ilike(f"%{search}%"))
    if category:
        q = q.filter(models.ListingMaster.category == category)
    if city:
        q = q.filter(models.ListingMaster.city == city)

    return q.order_by(models.ListingMaster.created_at.desc()).offset(skip).limit(limit).all()


# ─── stats endpoints (for the charts) ────────────────────

@app.get("/stats/category")
def category_stats(db: Session = Depends(get_db)):
    rows = db.query(
        models.ListingMaster.category,
        func.count(models.ListingMaster.id)
    ).group_by(models.ListingMaster.category).all()
    return {"category_stats": [{"category": cat, "count": cnt} for cat, cnt in rows]}


@app.get("/stats/city")
def city_stats(db: Session = Depends(get_db)):
    rows = db.query(
        models.ListingMaster.city,
        func.count(models.ListingMaster.id)
    ).group_by(models.ListingMaster.city).all()
    return {"city_stats": [{"city": c, "count": cnt} for c, cnt in rows]}


@app.get("/stats/source")
def source_stats(db: Session = Depends(get_db)):
    rows = db.query(
        models.ListingMaster.source,
        func.count(models.ListingMaster.id)
    ).group_by(models.ListingMaster.source).all()
    return {"source_stats": [{"source": s, "count": cnt} for s, cnt in rows]}


@app.get("/stats/all")
def all_stats(db: Session = Depends(get_db)):
    """combined stats — the frontend dashboard hits this one endpoint"""
    total = db.query(func.count(models.ListingMaster.id)).scalar()

    cats = db.query(
        models.ListingMaster.category, func.count(models.ListingMaster.id)
    ).group_by(models.ListingMaster.category).all()

    cities = db.query(
        models.ListingMaster.city, func.count(models.ListingMaster.id)
    ).group_by(models.ListingMaster.city).all()

    sources = db.query(
        models.ListingMaster.source, func.count(models.ListingMaster.id)
    ).group_by(models.ListingMaster.source).all()

    return {
        "total_listings": total,
        "category_stats": [{"category": c, "count": n} for c, n in cats],
        "city_stats": [{"city": c, "count": n} for c, n in cities],
        "source_stats": [{"source": s, "count": n} for s, n in sources]
    }


@app.post("/insert-bulk", dependencies=[Depends(verify_api_key)])
@limiter.limit("10/minute")
def bulk_insert(request: Request, data: List[schemas.ListingCreate], db: Session = Depends(get_db)):
    """bulk insert — the scraper calls this to push batches of listings"""
    inserted = 0
    skipped = 0
    try:
        for item in data:
            exists = db.query(models.ListingMaster).filter(
                models.ListingMaster.business_name == item.business_name,
                models.ListingMaster.phone == item.phone
            ).first()

            if not exists:
                db.add(models.ListingMaster(**item.model_dump()))
                inserted += 1
            else:
                skipped += 1

        db.commit()
        return {"status": "success", "inserted": inserted, "skipped": skipped}
    except Exception as e:
        db.rollback()
        return {"status": "error", "message": str(e)}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)