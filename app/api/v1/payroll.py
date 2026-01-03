"""
Payroll API Routes.

This module provides endpoints for payroll management including
salary structure, calculations, and payroll record CRUD operations.
"""

from fastapi import APIRouter, Depends, Query, status, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
import logging

from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.schemas.payroll import (
    PayrollCreate, PayrollUpdate, PayrollResponse,
    EmployeePayrollResponse
)
from app.services.payroll_service import PayrollService
from app.services.employee_service import EmployeeService

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/payroll", tags=["payroll"])


@router.get("/health")
async def health():
    """Payroll module health check endpoint"""
    return {"status": "payroll module ready"}


@router.post("", response_model=PayrollResponse, status_code=status.HTTP_201_CREATED)
async def create_payroll(
    data: PayrollCreate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Create payroll record for employee (Admin/HR only).

    Creates a new payroll record with automatic net_salary calculation.
    Each employee can only have one payroll record.
    """
    logger.info(f"Creating payroll for employee: {data.employee_id} by: {current_user['user_id']}")
    payroll = await PayrollService.create_payroll(db, data)
    return payroll


@router.get("/my", response_model=EmployeePayrollResponse)
async def get_my_payroll(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get my payroll information (read-only for employees).

    Returns the current user's payroll details including
    salary structure and net salary.
    """
    payroll = await PayrollService.get_by_employee_id(db, current_user["user_id"])
    if not payroll:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payroll information not found"
        )

    employee = await EmployeeService.get_by_id(db, current_user["user_id"])
    employee_name = f"{employee.first_name} {employee.last_name}" if employee else "Unknown"

    return EmployeePayrollResponse(
        employee_id=current_user["user_id"],
        employee_name=employee_name,
        payroll=payroll
    )


@router.get("", response_model=list[PayrollResponse])
async def get_all_payrolls(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Get all payroll records (Admin/HR only).

    Returns all payroll records with pagination support.
    """
    logger.info(f"Get all payrolls by: {current_user['user_id']}")
    payrolls, _ = await PayrollService.get_all_payrolls(db, skip, limit)
    return payrolls


@router.get("/{employee_id}", response_model=EmployeePayrollResponse)
async def get_employee_payroll(
    employee_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Get payroll for specific employee (Admin/HR only).

    Returns payroll details for the specified employee.
    """
    payroll = await PayrollService.get_by_employee_id(db, employee_id)
    if not payroll:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payroll not found for employee"
        )

    employee = await EmployeeService.get_by_id(db, employee_id)
    employee_name = f"{employee.first_name} {employee.last_name}" if employee else "Unknown"

    return EmployeePayrollResponse(
        employee_id=employee_id,
        employee_name=employee_name,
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
    Update payroll record (Admin/HR only).

    Updates payroll details and automatically recalculates net_salary.
    """
    logger.info(f"Updating payroll for employee: {employee_id} by: {current_user['user_id']}")
    payroll = await PayrollService.update_payroll(db, employee_id, data)
    return payroll


@router.delete("/{employee_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_payroll(
    employee_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin"))
):
    """
    Delete payroll record (Admin only).

    Permanently deletes the payroll record for the specified employee.
    """
    logger.warning(f"Deleting payroll for employee: {employee_id} by: {current_user['user_id']}")
    await PayrollService.delete_payroll(db, employee_id)
