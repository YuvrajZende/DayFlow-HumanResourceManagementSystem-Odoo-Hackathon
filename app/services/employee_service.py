from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError
from fastapi import HTTPException, status
from typing import Optional
import uuid
import logging

from app.models.employee import Employee, EmployeeRole
from app.schemas.employee import EmployeeCreate, EmployeeUpdate, EmployeeAdminUpdate

logger = logging.getLogger(__name__)


class EmployeeService:
    """Business logic for employee operations"""

    @staticmethod
    async def get_by_id(db: AsyncSession, employee_id: int | str) -> Optional[Employee]:
        """Get employee by DB ID (integer)"""
        # Convert to int if string is passed
        if isinstance(employee_id, str):
            try:
                employee_id = int(employee_id)
            except ValueError:
                return None
        result = await db.execute(select(Employee).where(Employee.id == employee_id))
        return result.scalar_one_or_none()

    @staticmethod
    async def get_by_employee_code(db: AsyncSession, employee_code: str) -> Optional[Employee]:
        """Get employee by employee_id (company code)"""
        result = await db.execute(
            select(Employee).where(Employee.employee_id == employee_code)
        )
        return result.scalar_one_or_none()

    @staticmethod
    async def get_by_email(db: AsyncSession, email: str) -> Optional[Employee]:
        """Get employee by email"""
        result = await db.execute(select(Employee).where(Employee.email == email))
        return result.scalar_one_or_none()

    @staticmethod
    async def list_all(
        db: AsyncSession,
        skip: int = 0,
        limit: int = 100
    ) -> tuple[list[Employee], int]:
        """List all employees with pagination"""
        result = await db.execute(
            select(Employee).offset(skip).limit(limit)
        )
        employees = result.scalars().all()

        # Get total count (efficient)
        count_result = await db.execute(select(func.count()).select_from(Employee))
        total = count_result.scalar() or 0

        return list(employees), total

    @staticmethod
    async def create(db: AsyncSession, data: EmployeeCreate) -> Employee:
        """Create new employee"""
        # Check if email already exists
        existing = await EmployeeService.get_by_email(db, data.email)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Email already registered"
            )

        # Check if employee_id already exists
        existing = await EmployeeService.get_by_employee_code(db, data.employee_id)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Employee ID already exists"
            )

        employee = Employee(
            id=str(uuid.uuid4()),
            **data.model_dump()
        )

        try:
            db.add(employee)
            await db.flush()
            await db.refresh(employee)
            return employee
        except IntegrityError as e:
            await db.rollback()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Failed to create employee: {str(e)}"
            )

    @staticmethod
    async def update(
        db: AsyncSession,
        employee_id: str,
        data: EmployeeUpdate | EmployeeAdminUpdate,
        is_admin: bool = False
    ) -> Employee:
        """Update employee profile"""
        employee = await EmployeeService.get_by_id(db, employee_id)
        if not employee:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Employee not found"
            )

        # Update only allowed fields based on role
        update_data = data.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(employee, field, value)

        await db.flush()
        await db.refresh(employee)
        return employee

    @staticmethod
    async def delete(db: AsyncSession, employee_id: str) -> None:
        """Delete employee"""
        employee = await EmployeeService.get_by_id(db, employee_id)
        if not employee:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Employee not found"
            )

        await db.delete(employee)
        await db.flush()
