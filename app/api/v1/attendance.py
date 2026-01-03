"""
Attendance API Routes.

This module provides endpoints for employee attendance management including
check-in, check-out, and attendance record CRUD operations.
"""

from datetime import date, timedelta
from fastapi import APIRouter, Depends, Query, status, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
import logging

from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.schemas.attendance import (
    AttendanceCreate, AttendanceCheckIn, AttendanceCheckOut,
    AttendanceResponse, EmployeeAttendanceResponse
)
from app.services.attendance_service import AttendanceService
from app.services.employee_service import EmployeeService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/attendance", tags=["attendance"])


@router.get("/health")
async def health():
    """Attendance module health check endpoint"""
    return {"status": "attendance module ready"}


@router.post("/check-in", response_model=AttendanceResponse)
async def check_in(
    data: AttendanceCheckIn = None,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Check in for the day.

    Creates a new attendance record for the current user.
    Can only check in once per day.
    """
    logger.info(f"Check-in request from user: {current_user['user_id']}")
    check_in_data = data or AttendanceCheckIn()
    attendance = await AttendanceService.check_in(
        db, current_user["user_id"], check_in_data
    )
    logger.info(f"Check-in successful for user: {current_user['user_id']}")
    return attendance


@router.post("/check-out", response_model=AttendanceResponse)
async def check_out(
    data: AttendanceCheckOut = None,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Check out for the day.

    Updates today's attendance record with check-out time and
    calculates hours worked.
    """
    logger.info(f"Check-out request from user: {current_user['user_id']}")
    check_out_data = data or AttendanceCheckOut()
    attendance = await AttendanceService.check_out(
        db, current_user["user_id"], check_out_data
    )
    logger.info(f"Check-out successful for user: {current_user['user_id']}")
    return attendance


@router.get("/my", response_model=EmployeeAttendanceResponse)
async def get_my_attendance(
    start_date: date = None,
    end_date: date = None,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get my attendance records.

    Returns attendance records for the current user within the
    specified date range. Defaults to last 30 days.
    """
    if not start_date:
        start_date = date.today() - timedelta(days=30)
    if not end_date:
        end_date = date.today()

    attendances = await AttendanceService.get_employee_attendance(
        db, current_user["user_id"], start_date, end_date
    )

    employee = await EmployeeService.get_by_id(db, current_user["user_id"])
    employee_name = f"{employee.first_name} {employee.last_name}" if employee else "Unknown"

    return EmployeeAttendanceResponse(
        employee_id=current_user["user_id"],
        employee_name=employee_name,
        attendances=attendances,
        period_start=start_date,
        period_end=end_date
    )


@router.get("", response_model=list[AttendanceResponse])
async def get_all_attendance(
    start_date: date = Query(None, description="Start date filter"),
    end_date: date = Query(None, description="End date filter"),
    employee_id: str = None,
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(100, ge=1, le=1000, description="Number of records to return"),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Get all attendance records (Admin/HR only).

    Supports filtering by employee and date range.
    """
    logger.info(f"Get all attendance request by: {current_user['user_id']}")
    
    # Default to last 30 days if not provided
    if not start_date:
        start_date = date.today() - timedelta(days=30)
    if not end_date:
        end_date = date.today()
    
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
    Create attendance record manually (Admin/HR only).

    Allows creating or overriding attendance records for any employee.
    """
    logger.info(f"Creating manual attendance for employee: {employee_id} by: {current_user['user_id']}")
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
    Update attendance record (Admin/HR only).

    Allows modifying attendance records.
    """
    logger.info(f"Updating attendance: {attendance_id} by: {current_user['user_id']}")
    attendance = await AttendanceService.update_attendance(db, attendance_id, data)
    return attendance


@router.delete("/{attendance_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_attendance(
    attendance_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin"))
):
    """
    Delete attendance record (Admin only).
    """
    logger.warning(f"Deleting attendance: {attendance_id} by: {current_user['user_id']}")
    await AttendanceService.delete_attendance(db, attendance_id)
