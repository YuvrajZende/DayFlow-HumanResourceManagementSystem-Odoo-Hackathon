from fastapi import APIRouter, Depends, status, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.schemas.payroll import (
    PayrollCreate, PayrollUpdate, PayrollResponse,
    EmployeePayrollResponse
)
from app.services.payroll_service import PayrollService
from app.services.employee_service import EmployeeService

router = APIRouter(prefix="/payroll", tags=["payroll"])


@router.post("", response_model=PayrollResponse, status_code=status.HTTP_201_CREATED)
async def create_payroll(
    data: PayrollCreate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Create payroll record for an employee.

    Business rules:
    - Admin/HR only
    - Each employee can only have one payroll record
    - Net salary is auto-calculated: basic + allowances - deductions

    Args:
        data: Payroll creation data with employee_id and salary details

    Returns:
        Created payroll record with calculated net_salary
    """
    payroll = await PayrollService.create_payroll(db, data)
    return payroll


@router.get("/my", response_model=EmployeePayrollResponse)
async def get_my_payroll(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get current user's payroll information (read-only).

    Employees can only view their own payroll data.

    Returns:
        Employee's payroll details with employee name
    """
    payroll = await PayrollService.get_by_employee_id(db, current_user["user_id"])
    if not payroll:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payroll information not found. Please contact HR."
        )

    employee = await EmployeeService.get_by_id(db, current_user["user_id"])

    return EmployeePayrollResponse(
        employee_id=current_user["user_id"],
        employee_name=employee.full_name if employee else "Unknown",
        payroll=payroll
    )


@router.get("", response_model=list[PayrollResponse])
async def get_all_payrolls(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Get all payroll records with pagination.

    Business rules:
    - Admin/HR only
    - Returns paginated list of all payroll records

    Args:
        skip: Number of records to skip (default: 0)
        limit: Maximum records to return (default: 100)

    Returns:
        List of payroll records
    """
    payrolls, _ = await PayrollService.get_all_payrolls(db, skip, limit)
    return payrolls


@router.get("/{employee_id}", response_model=EmployeePayrollResponse)
async def get_employee_payroll(
    employee_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Get payroll for a specific employee.

    Business rules:
    - Admin/HR only
    - View any employee's payroll details

    Args:
        employee_id: Employee's Clerk user ID

    Returns:
        Employee's payroll details with employee name

    Raises:
        HTTPException 404: If payroll not found for employee
    """
    payroll = await PayrollService.get_by_employee_id(db, employee_id)
    if not payroll:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payroll not found for employee"
        )

    employee = await EmployeeService.get_by_id(db, employee_id)

    return EmployeePayrollResponse(
        employee_id=employee_id,
        employee_name=employee.full_name if employee else "Unknown",
        payroll=payroll
    )


@router.put("/{employee_id}", response_model=PayrollResponse)
async def update_payroll(
    employee_id: str,
    data: PayrollUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Update payroll record for an employee.

    Business rules:
    - Admin/HR only
    - Net salary is auto-recalculated based on updated values
    - Employee ID cannot be changed

    Args:
        employee_id: Employee's Clerk user ID
        data: Updated payroll data

    Returns:
        Updated payroll record with recalculated net_salary

    Raises:
        HTTPException 404: If payroll not found for employee
    """
    payroll = await PayrollService.update_payroll(db, employee_id, data)
    return payroll


@router.delete("/{employee_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_payroll(
    employee_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin"))
):
    """
    Delete payroll record.

    Business rules:
    - Admin only (not HR)
    - Permanently removes payroll record

    Args:
        employee_id: Employee's Clerk user ID

    Raises:
        HTTPException 404: If payroll not found
    """
    await PayrollService.delete_payroll(db, employee_id)
