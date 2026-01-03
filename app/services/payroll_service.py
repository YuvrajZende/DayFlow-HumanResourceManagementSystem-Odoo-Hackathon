from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from fastapi import HTTPException, status
from decimal import Decimal
import uuid
import logging

from app.models.payroll import Payroll
from app.schemas.payroll import PayrollCreate, PayrollUpdate

logger = logging.getLogger(__name__)


class PayrollService:
    """Business logic for payroll operations"""

    @staticmethod
    async def get_by_employee_id(db: AsyncSession, employee_id: str) -> Payroll | None:
        """
        Get payroll record for a specific employee.

        Args:
            db: Database session
            employee_id: Employee's Clerk user ID

        Returns:
            Payroll record or None if not found
        """
        result = await db.execute(
            select(Payroll).where(Payroll.employee_id == employee_id)
        )
        return result.scalar_one_or_none()

    @staticmethod
    async def get_all_payrolls(
        db: AsyncSession,
        skip: int = 0,
        limit: int = 100
    ) -> tuple[list[Payroll], int]:
        """
        Get all payroll records with pagination.

        Args:
            db: Database session
            skip: Number of records to skip
            limit: Maximum number of records to return

        Returns:
            Tuple of (payroll records list, total count)
        """
        result = await db.execute(
            select(Payroll).offset(skip).limit(limit)
        )
        payrolls = list(result.scalars().all())

        # Get total count (efficient)
        count_result = await db.execute(select(func.count()).select_from(Payroll))
        total = count_result.scalar() or 0

        return payrolls, total

    @staticmethod
    async def create_payroll(db: AsyncSession, data: PayrollCreate) -> Payroll:
        """
        Create a new payroll record for an employee.

        Business rules:
        - Each employee can only have one payroll record
        - Net salary is calculated as: basic + allowances - deductions
        - Uses Decimal type for monetary precision

        Args:
            db: Database session
            data: Payroll creation data

        Returns:
            Created payroll record

        Raises:
            HTTPException 400: If payroll already exists for employee
        """
        # Check if payroll already exists for employee
        existing = await PayrollService.get_by_employee_id(db, data.employee_id)
        if existing:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Payroll already exists for this employee. Each employee can only have one payroll record."
            )

        # Calculate net salary using Decimal for monetary precision
        # Formula: net_salary = basic + allowances - deductions
        total_allowances = (
            Decimal(str(data.housing_allowance)) +
            Decimal(str(data.transport_allowance)) +
            Decimal(str(data.other_allowances))
        )
        total_deductions = (
            Decimal(str(data.tax_deduction)) +
            Decimal(str(data.insurance_deduction)) +
            Decimal(str(data.other_deductions))
        )

        basic_salary = Decimal(str(data.basic_salary))
        net_salary = basic_salary + total_allowances - total_deductions

        # Create payroll record
        payroll = Payroll(
            id=str(uuid.uuid4()),
            employee_id=data.employee_id,
            basic_salary=basic_salary,
            housing_allowance=Decimal(str(data.housing_allowance)),
            transport_allowance=Decimal(str(data.transport_allowance)),
            other_allowances=Decimal(str(data.other_allowances)),
            tax_deduction=Decimal(str(data.tax_deduction)),
            insurance_deduction=Decimal(str(data.insurance_deduction)),
            other_deductions=Decimal(str(data.other_deductions)),
            net_salary=net_salary,
            effective_date=data.effective_date
        )

        db.add(payroll)
        await db.flush()
        await db.refresh(payroll)
        return payroll

    @staticmethod
    async def update_payroll(
        db: AsyncSession,
        employee_id: str,
        data: PayrollUpdate
    ) -> Payroll:
        """
        Update an existing payroll record.

        Automatically recalculates net_salary based on updated values.

        Args:
            db: Database session
            employee_id: Employee's Clerk user ID
            data: Payroll update data

        Returns:
            Updated payroll record

        Raises:
            HTTPException 404: If payroll not found for employee
        """
        payroll = await PayrollService.get_by_employee_id(db, employee_id)
        if not payroll:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payroll not found for employee"
            )

        # Update fields from request data
        update_data = data.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            if field != "employee_id":  # Never update employee_id
                # Convert to Decimal for monetary fields
                if field in [
                    "basic_salary", "housing_allowance", "transport_allowance",
                    "other_allowances", "tax_deduction", "insurance_deduction",
                    "other_deductions"
                ]:
                    setattr(payroll, field, Decimal(str(value)))
                else:
                    setattr(payroll, field, value)

        # Recalculate net salary
        # Formula: net_salary = basic + allowances - deductions
        total_allowances = (
            payroll.housing_allowance +
            payroll.transport_allowance +
            payroll.other_allowances
        )
        total_deductions = (
            payroll.tax_deduction +
            payroll.insurance_deduction +
            payroll.other_deductions
        )
        payroll.net_salary = payroll.basic_salary + total_allowances - total_deductions

        await db.flush()
        await db.refresh(payroll)
        return payroll

    @staticmethod
    async def delete_payroll(db: AsyncSession, employee_id: str) -> None:
        """
        Delete a payroll record.

        Args:
            db: Database session
            employee_id: Employee's Clerk user ID

        Raises:
            HTTPException 404: If payroll not found
        """
        payroll = await PayrollService.get_by_employee_id(db, employee_id)
        if not payroll:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Payroll not found"
            )

        await db.delete(payroll)
        await db.flush()
