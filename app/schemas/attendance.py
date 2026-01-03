from datetime import date, time
from pydantic import BaseModel, ConfigDict, field_validator
from app.models.attendance import AttendanceStatus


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


class AttendanceResponse(AttendanceBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    employee_id: str
    check_in_time: time | None
    check_out_time: time | None
    hours_worked: str | None


class EmployeeAttendanceResponse(BaseModel):
    """Attendance records for a specific employee"""
    employee_id: str
    employee_name: str
    attendances: list[AttendanceResponse]
    period_start: date
    period_end: date
