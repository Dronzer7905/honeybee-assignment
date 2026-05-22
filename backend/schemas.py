# schemas.py
# pydantic models for request/response validation

from pydantic import BaseModel
from datetime import datetime
from typing import Optional


class ListingBase(BaseModel):
    business_name: str
    category: str
    city: str
    address: str
    phone: str
    website: Optional[str] = None
    source: str
    source_link: Optional[str] = None
    status: Optional[str] = "New"


class StatusUpdate(BaseModel):
    status: str


class ListingCreate(ListingBase):
    """used when inserting new entries — same fields as base"""
    pass


class Listing(ListingBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True  # so sqlalchemy rows work with pydantic


# response models for the dashboard charts
class CategoryStat(BaseModel):
    category: str
    count: int

class CityStat(BaseModel):
    city: str
    count: int

class SourceStat(BaseModel):
    source: str
    count: int

class DashboardStats(BaseModel):
    total_listings: int
    category_stats: list[CategoryStat]
    city_stats: list[CityStat]
    source_stats: list[SourceStat]
