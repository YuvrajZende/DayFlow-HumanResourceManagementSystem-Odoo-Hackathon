from datetime import date, time
from pydantic import BaseModel, ConfigDict
from app.models.attendance import AttendanceStatus
from typing import Optional


class AttendanceBase(BaseModel):
    date: date
    status: AttendanceStatus = AttendanceStatus.PRESENT
    remarks: str | None = None


class AttendanceCheckIn(BaseModel):
    """Request for check-in"""
    check_in_time: time | None = None  # Default to now if not provided


class AttendanceCheckOut(BaseModel):
    """Request for check-out"""
    check_out_time: time | None = None  # Default to now if not provided


class AttendanceCreate(AttendanceBase):
    pass


class EmployeeBasicInfo(BaseModel):
    """Basic employee info for embedding"""
    model_config = ConfigDict(from_attributes=True)
    id: int
    first_name: str
    last_name: str
    employee_id: str


class AttendanceResponse(AttendanceBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    employee_id: int
    check_in_time: time | None
    check_out_time: time | None
    hours_worked: str | None
    employee: Optional[EmployeeBasicInfo] = None


class EmployeeAttendanceResponse(BaseModel):
    """Attendance records for a specific employee"""
    employee_id: int
    employee_name: str
    attendances: list[AttendanceResponse]
    period_start: date
    period_end: date
