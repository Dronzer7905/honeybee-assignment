"""
Database export utility for creating SQL dumps.
"""

import sys
import os
from datetime import datetime
from sqlalchemy import func
from database import SessionLocal
import models


def export_dump():
    """create a sql dump file with create table + all the insert statements"""
    db = SessionLocal()
    try:
        listings = db.query(models.ListingMaster).all()

        if not listings:
            print("no listings in database — nothing to export")
            return

        dump_file = os.path.join(
            os.path.dirname(os.path.dirname(__file__)),
            "database_dump.sql"
        )

        with open(dump_file, 'w', encoding='utf-8') as f:
            f.write("-- Honeybee Business Listings - Database Dump\n")
            f.write(f"-- exported: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n")
            f.write(f"-- total records: {len(listings)}\n\n")

            f.write("CREATE DATABASE IF NOT EXISTS honeybee_db;\n")
            f.write("USE honeybee_db;\n\n")

            f.write("DROP TABLE IF EXISTS listing_master;\n\n")
            f.write("""CREATE TABLE listing_master (
  id INT AUTO_INCREMENT PRIMARY KEY,
  business_name VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL,
  city VARCHAR(100) NOT NULL,
  address TEXT,
  phone VARCHAR(20),
  website VARCHAR(255),
  source VARCHAR(50),
  source_link TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_category (category),
  INDEX idx_city (city),
  INDEX idx_source (source),
  INDEX idx_created_at (created_at),
  UNIQUE KEY uix_name_phone (business_name, phone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n""")

            # write all the data as insert statements
            f.write("INSERT INTO listing_master (business_name, category, city, address, phone, website, source, source_link, created_at) VALUES\n")

            for i, row in enumerate(listings):
                # escape single quotes in the data
                bname = row.business_name.replace("'", "\\'") if row.business_name else ""
                cat = row.category.replace("'", "\\'") if row.category else ""
                city = row.city.replace("'", "\\'") if row.city else ""
                addr = row.address.replace("'", "\\'") if row.address else ""
                phone = row.phone.replace("'", "\\'") if row.phone else ""
                ws = row.website.replace("'", "\\'") if row.website else "Not Available"
                src = row.source.replace("'", "\\'") if row.source else ""
                sl = row.source_link.replace("'", "\\'") if row.source_link else "Not Available"
                ts = row.created_at.strftime("%Y-%m-%d %H:%M:%S") if row.created_at else ""

                line = f"('{bname}', '{cat}', '{city}', '{addr}', '{phone}', '{ws}', '{src}', '{sl}', '{ts}')"

                if i < len(listings) - 1:
                    f.write(line + ",\n")
                else:
                    f.write(line + ";\n")

        print(f"\nexported {len(listings)} rows to {dump_file}")

    except Exception as e:
        print(f"export failed: {e}")
    finally:
        db.close()


def print_stats():
    """quick summary of whats in the database"""
    db = SessionLocal()
    try:
        total = db.query(func.count(models.ListingMaster.id)).scalar()
        num_cats = db.query(func.count(func.distinct(models.ListingMaster.category))).scalar()
        num_cities = db.query(func.count(func.distinct(models.ListingMaster.city))).scalar()
        num_sources = db.query(func.count(func.distinct(models.ListingMaster.source))).scalar()

        print("\n" + "="*40)
        print("DATABASE STATS")
        print("="*40)
        print(f"total listings:    {total}")
        print(f"categories:        {num_cats}")
        print(f"cities:            {num_cities}")
        print(f"sources:           {num_sources}")

        # category breakdown
        print("\nby category:")
        cats = db.query(
            models.ListingMaster.category,
            func.count(models.ListingMaster.id)
        ).group_by(models.ListingMaster.category).all()
        for name, count in cats:
            print(f"  {name}: {count}")

        # city breakdown
        print("\nby city:")
        cities = db.query(
            models.ListingMaster.city,
            func.count(models.ListingMaster.id)
        ).group_by(models.ListingMaster.city).all()
        for name, count in cities:
            print(f"  {name}: {count}")

        # source breakdown
        print("\nby source:")
        sources = db.query(
            models.ListingMaster.source,
            func.count(models.ListingMaster.id)
        ).group_by(models.ListingMaster.source).all()
        for name, count in sources:
            print(f"  {name}: {count}")

        print("="*40)

    except Exception as e:
        print(f"couldn't get stats: {e}")
    finally:
        db.close()


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "stats":
        print_stats()
    else:
        export_dump()
        print_stats()
