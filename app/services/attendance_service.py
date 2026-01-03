from datetime import date, datetime, time, timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func
from fastapi import HTTPException, status
import uuid
import logging

from app.models.attendance import Attendance, AttendanceStatus
from app.schemas.attendance import AttendanceCreate, AttendanceCheckIn, AttendanceCheckOut

logger = logging.getLogger(__name__)


class AttendanceService:
    """Business logic for attendance operations"""

    @staticmethod
    async def get_by_id(db: AsyncSession, attendance_id: str) -> Attendance | None:
        """Get attendance by ID"""
        from sqlalchemy.orm import selectinload
        result = await db.execute(
            select(Attendance)
            .options(selectinload(Attendance.employee))
            .where(Attendance.id == attendance_id)
        )
        return result.scalar_one_or_none()

    @staticmethod
    async def get_employee_attendance(
        db: AsyncSession,
        employee_id: str,
        start_date: date,
        end_date: date
    ) -> list[Attendance]:
        """Get attendance records for an employee within date range"""
        from sqlalchemy.orm import selectinload
        result = await db.execute(
            select(Attendance)
            .options(selectinload(Attendance.employee))
            .where(
                and_(
                    Attendance.employee_id == employee_id,
                    Attendance.date >= start_date,
                    Attendance.date <= end_date
                )
            )
            .order_by(Attendance.date.desc())
        )
        return list(result.scalars().all())

    @staticmethod
    async def get_all_attendance(
        db: AsyncSession,
        start_date: date,
        end_date: date,
        skip: int = 0,
        limit: int = 100
    ) -> tuple[list[Attendance], int]:
        """Get all attendance records with date range filter and pagination"""
        from sqlalchemy.orm import selectinload
        result = await db.execute(
            select(Attendance)
            .options(selectinload(Attendance.employee))  # Eagerly load employee
            .where(
                and_(
                    Attendance.date >= start_date,
                    Attendance.date <= end_date
                )
            )
            .order_by(Attendance.date.desc())
            .offset(skip)
            .limit(limit)
        )
        attendances = list(result.scalars().all())

        # Count total (efficient)
        count_result = await db.execute(
            select(func.count()).select_from(
                select(Attendance).where(
                    and_(
                        Attendance.date >= start_date,
                        Attendance.date <= end_date
                    )
                ).subquery()
            )
        )
        total = count_result.scalar() or 0

        return attendances, total

    @staticmethod
    async def check_in(
        db: AsyncSession,
        employee_id: str,
        check_in_data: AttendanceCheckIn
    ) -> Attendance:
        """Employee check-in for the day"""
        today = date.today()

        # Check if already checked in today
        result = await db.execute(
            select(Attendance).where(
                and_(
                    Attendance.employee_id == employee_id,
                    Attendance.date == today
                )
            )
        )
        existing = result.scalar_one_or_none()

        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Already checked in today"
            )

        # Use provided time or current time
        check_in_time = check_in_data.check_in_time or datetime.now().time()

        attendance = Attendance(
            id=str(uuid.uuid4()),
            employee_id=employee_id,
            date=today,
            status=AttendanceStatus.PRESENT,
            check_in_time=check_in_time
        )

        db.add(attendance)
        await db.flush()
        
        # Reload with employee relationship
        from sqlalchemy.orm import selectinload
        result = await db.execute(
            select(Attendance)
            .options(selectinload(Attendance.employee))
            .where(Attendance.id == attendance.id)
        )
        return result.scalar_one()

    @staticmethod
    async def check_out(
        db: AsyncSession,
        employee_id: str,
        check_out_data: AttendanceCheckOut
    ) -> Attendance:
        """Employee check-out with hours worked calculation"""
        today = date.today()

        # Get today's attendance
        result = await db.execute(
            select(Attendance).where(
                and_(
                    Attendance.employee_id == employee_id,
                    Attendance.date == today
                )
            )
        )
        attendance = result.scalar_one_or_none()

        if not attendance:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No check-in found for today"
            )

        if attendance.check_out_time:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Already checked out today"
            )

        # Use provided time or current time
        check_out_time = check_out_data.check_out_time or datetime.now().time()

        # Calculate hours worked in H:MM format
        if attendance.check_in_time:
            check_in_dt = datetime.combine(today, attendance.check_in_time)
            check_out_dt = datetime.combine(today, check_out_time)
            duration = check_out_dt - check_in_dt

            # Handle overnight case
            if duration.total_seconds() < 0:
                duration += timedelta(days=1)

            hours = int(duration.total_seconds() // 3600)
            minutes = int((duration.total_seconds() % 3600) // 60)
            attendance.hours_worked = f"{hours}:{minutes:02d}"

        attendance.check_out_time = check_out_time
        await db.flush()
        
        # Reload with employee relationship
        from sqlalchemy.orm import selectinload
        result = await db.execute(
            select(Attendance)
            .options(selectinload(Attendance.employee))
            .where(Attendance.id == attendance.id)
        )
        return result.scalar_one()

    @staticmethod
    async def create_attendance(
        db: AsyncSession,
        employee_id: str,
        data: AttendanceCreate
    ) -> Attendance:
        """Admin creates manual attendance record"""
        attendance = Attendance(
            id=str(uuid.uuid4()),
            employee_id=employee_id,
            **data.model_dump()
        )
        db.add(attendance)
        await db.flush()
        await db.refresh(attendance)
        return attendance

    @staticmethod
    async def update_attendance(
        db: AsyncSession,
        attendance_id: str,
        data: AttendanceCreate
    ) -> Attendance:
        """Update attendance record"""
        attendance = await AttendanceService.get_by_id(db, attendance_id)
        if not attendance:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Attendance not found"
            )

        for field, value in data.model_dump(exclude_unset=True).items():
            setattr(attendance, field, value)

        await db.flush()
        await db.refresh(attendance)
        return attendance

    @staticmethod
    async def delete_attendance(db: AsyncSession, attendance_id: str) -> None:
        """Delete attendance record"""
        attendance = await AttendanceService.get_by_id(db, attendance_id)
        if not attendance:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Attendance not found"
            )
        await db.delete(attendance)
        await db.flush()
