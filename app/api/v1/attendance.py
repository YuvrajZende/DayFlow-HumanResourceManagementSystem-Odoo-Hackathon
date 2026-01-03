from datetime import date, timedelta
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.schemas.attendance import (
    AttendanceCreate, AttendanceCheckIn, AttendanceCheckOut,
    AttendanceResponse, EmployeeAttendanceResponse
)
from app.services.attendance_service import AttendanceService

router = APIRouter(prefix="/attendance", tags=["attendance"])


@router.post("/check-in", response_model=AttendanceResponse)
async def check_in(
    data: AttendanceCheckIn | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Check in for the day

    - Uses current time if no check_in_time provided
    - Prevents duplicate check-in for same day
    """
    check_in_data = data or AttendanceCheckIn()
    attendance = await AttendanceService.check_in(
        db, current_user["user_id"], check_in_data
    )
    return attendance


@router.post("/check-out", response_model=AttendanceResponse)
async def check_out(
    data: AttendanceCheckOut | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Check out for the day

    - Uses current time if no check_out_time provided
    - Calculates hours_worked automatically
    - Prevents check-out if already checked out
    """
    check_out_data = data or AttendanceCheckOut()
    attendance = await AttendanceService.check_out(
        db, current_user["user_id"], check_out_data
    )
    return attendance


@router.get("/my", response_model=EmployeeAttendanceResponse)
async def get_my_attendance(
    start_date: date | None = None,
    end_date: date | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get my attendance records

    - Defaults to last 30 days if no date range provided
    """
    if not start_date:
        start_date = date.today() - timedelta(days=30)
    if not end_date:
        end_date = date.today()

    attendances = await AttendanceService.get_employee_attendance(
        db, current_user["user_id"], start_date, end_date
    )

    # Get employee name from attendance records or user info
    employee_name = current_user.get("email", "Unknown")

    return EmployeeAttendanceResponse(
        employee_id=current_user["user_id"],
        employee_name=employee_name,
        attendances=attendances,
        period_start=start_date,
        period_end=end_date
    )


@router.get("", response_model=list[AttendanceResponse])
async def get_all_attendance(
    start_date: date = Query(..., description="Start date filter"),
    end_date: date = Query(..., description="End date filter"),
    employee_id: str | None = None,
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Get all attendance records (Admin/HR only)

    - Filter by date range (required)
    - Optionally filter by employee_id
    - Supports pagination
    """
    if employee_id:
        attendances = await AttendanceService.get_employee_attendance(
            db, employee_id, start_date, end_date
        )
        return attendances

    attendances, _ = await AttendanceService.get_all_attendance(
        db, start_date, end_date, skip, limit
    )
    return attendances


@router.post("/{employee_id}", response_model=AttendanceResponse, status_code=status.HTTP_201_CREATED)
async def create_attendance(
    employee_id: str,
    data: AttendanceCreate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Create attendance record manually (Admin/HR only)

    - Allows creating attendance with custom dates and times
    - Useful for correcting records or adding manual entries
    """
    attendance = await AttendanceService.create_attendance(db, employee_id, data)
    return attendance


@router.put("/{attendance_id}", response_model=AttendanceResponse)
async def update_attendance(
    attendance_id: str,
    data: AttendanceCreate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Update attendance record (Admin/HR only)

    - Can modify any attendance field
    - Hours worked may need manual recalculation if times change
    """
    attendance = await AttendanceService.update_attendance(db, attendance_id, data)
    return attendance


@router.delete("/{attendance_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_attendance(
    attendance_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin"))
):
    """
    Delete attendance record (Admin only)

    - Permanently removes the attendance record
    - Use with caution
    """
    await AttendanceService.delete_attendance(db, attendance_id)
