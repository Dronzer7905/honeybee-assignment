# Business Listings Dashboard

A full-stack lead generation dashboard that scrapes business data from Google Maps, stores it in MySQL, and provides interactive visualizations.

## Tech Stack
- **Frontend:** React.js (Vite + Tailwind CSS + Recharts)
- **Backend:** FastAPI (Python) with SQLAlchemy
- **Database:** MySQL
- **Scraping:** Selenium + Chrome WebDriver

## Features
- Scrapes 500+ business listings from Google Maps
- Captures: business name, category, city, address, phone, source
- Stores data in MySQL with duplicate prevention (unique constraint on name+phone)
- Dashboard shows city-wise, category-wise, and source-wise counts via bar and pie charts
- Search, filter by category/city, pagination
- CSV export, API key auth, rate limiting on sensitive endpoints

## Setup

### Prerequisites
- Python 3.9+
- Node.js 18+
- MySQL running locally
- Chrome browser (for scraping)

### Database
```sql
CREATE DATABASE honeybee_db;
```
Or import the provided dump:
```
mysql -u root -p < database_dump.sql
```

### Backend
```bash
cd backend
python -m venv venv
venv\Scripts\activate        # windows
pip install -r requirements.txt
cp .env.example .env         # edit with your mysql credentials
uvicorn main:app --reload
```

### Frontend
```bash
cd frontend-react
npm install
cp .env.example .env
npm run dev
```

Or just double-click `QUICK_START.bat` to launch both.

## API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/` | No | Health check |
| GET | `/listings` | No | Paginated listings with search/filter |
| GET | `/stats/all` | No | Combined dashboard stats |
| GET | `/stats/city` | No | City-wise count |
| GET | `/stats/category` | No | Category-wise count |
| GET | `/stats/source` | No | Source-wise count |
| POST | `/insert-bulk` | Yes | Bulk insert listings |
| POST | `/scrape` | Yes | Trigger scraper in background |
| POST | `/sync-cache` | Yes | Push cached JSON to MySQL |
| GET | `/export` | No | Download all listings as CSV |

Protected endpoints need an `X-API-Key` header matching the key in `.env`.

## Project Structure
```
honeybee-assignment/
├── backend/
│   ├── main.py                 # FastAPI routes
│   ├── models.py               # SQLAlchemy model (listing_master)
│   ├── schemas.py              # Pydantic request/response models
│   ├── database.py             # MySQL connection setup
│   ├── scrapper-scripts-v2.py  # Google Maps scraper (Selenium)
│   ├── data_manager.py         # Mock data generator + DB loader
│   ├── export_data.py          # SQL dump exporter
│   ├── requirements.txt
│   └── .env.example
├── frontend-react/
│   ├── src/
│   │   ├── App.jsx             # Main dashboard component
│   │   ├── main.jsx            # React entry point
│   │   └── index.css           # Global styles
│   ├── package.json
│   └── .env.example
├── database_schema.sql         # Table schema
├── database_dump.sql           # Full data dump (schema + rows)
├── QUICK_START.bat             # One-click launcher (Windows)
└── README.md
```

## Scraping Approach
The scraper uses Selenium with Chrome in headless mode. For each search query (e.g. "hotels in delhi"), it:
1. Opens Google Maps search results
2. Scrolls the results panel to load more listings
3. Clicks each listing card to access the details pane
4. Extracts name, address, and phone from the details panel using XPath selectors
5. Saves to a JSON cache every 10 entries so progress isn't lost
6. Pushes batches to the backend API for database insertion

The scraper includes anti-detection measures (custom user-agent, webdriver flag removal) and handles stale results by moving to the next query after 3 scrolls with no new data.

**Note:** Google Maps DOM structure changes frequently. If selectors break, they'll need updating. The mock data generator (`data_manager.py`) can be used as a fallback.

## Challenges
- **Google Maps selectors keep changing** — had to use multiple fallback selectors and test different XPath approaches before finding reliable ones
- **Duplicate handling** — solved with a unique constraint on business_name + phone in MySQL
- **Incremental saves** — scraper writes to JSON cache and pushes to API every 10 entries, so a crash doesn't lose everything
- **Rate limiting** — added slowapi to prevent abuse of the scrape and bulk insert endpoints

## Security
- API key authentication on mutation endpoints (scrape, bulk insert, sync)
- Rate limiting (5/min for scrape, 10/min for bulk insert)
- Environment variables for all secrets — no credentials in source code
- CORS restricted to frontend origins only
