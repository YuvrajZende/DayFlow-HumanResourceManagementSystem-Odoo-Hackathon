from datetime import datetime
from sqlalchemy import Column, DateTime, func
from app.core.database import Base


class TimestampMixin:
    """Add created_at and updated_at timestamps"""
    created_at = Column(DateTime, default=func.now(), nullable=False)
    updated_at = Column(DateTime, default=func.now(), onupdate=func.now(), nullable=False)
