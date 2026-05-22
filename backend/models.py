# models.py
# sqlalchemy model for the listing_master table

from sqlalchemy import Column, Integer, String, DateTime, Text, UniqueConstraint
from database import Base
import datetime


class ListingMaster(Base):
    __tablename__ = "listing_master"

    id = Column(Integer, primary_key=True, index=True)
    business_name = Column(String(255), nullable=False)
    category = Column(String(100), nullable=False)
    city = Column(String(100), nullable=False)
    address = Column(Text)
    phone = Column(String(20))
    website = Column(String(255))
    source = Column(String(50))
    source_link = Column(Text)
    status = Column(String(30), default="New")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    # prevent same business+phone from being inserted twice
    __table_args__ = (
        UniqueConstraint('business_name', 'phone', name='uix_name_phone'),
    )