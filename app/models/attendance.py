from datetime import date, datetime, time
from sqlalchemy import Column, String, Date, DateTime, Time, Enum, ForeignKey, UniqueConstraint, Integer
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import TimestampMixin
import enum


class AttendanceStatus(str, enum.Enum):
    PRESENT = "present"
    ABSENT = "absent"
    HALF_DAY = "half_day"
    LEAVE = "leave"


class Attendance(Base, TimestampMixin):
    __tablename__ = "attendances"

    id = Column(String(36), primary_key=True)
    employee_id = Column(Integer, ForeignKey("employees.id", ondelete="CASCADE"), nullable=False)
    date = Column(Date, nullable=False, index=True)
    status = Column(Enum(AttendanceStatus), default=AttendanceStatus.PRESENT, nullable=False)

    # Check-in/out times
    check_in_time = Column(Time)
    check_out_time = Column(Time)

    # Hours worked
    hours_worked = Column(String(10))  # Format: "8:00"

    # Notes
    remarks = Column(String(500))

    # Relationship
    employee = relationship("Employee", back_populates="attendances")

    __table_args__ = (
        # Prevent duplicate attendance records for same employee on same day
        UniqueConstraint('employee_id', 'date', name='uq_employee_date'),
    )
