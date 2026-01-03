from fastapi import APIRouter, Depends, status, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.schemas.employee import (
    EmployeeCreate, EmployeeUpdate, EmployeeAdminUpdate,
    EmployeeResponse, EmployeeListResponse
)
from app.services.employee_service import EmployeeService

router = APIRouter(prefix="/employees", tags=["employees"])


@router.post("", response_model=EmployeeResponse, status_code=status.HTTP_201_CREATED)
async def create_employee(
    data: EmployeeCreate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """Create new employee (Admin/HR only)"""
    employee = await EmployeeService.create(db, data)
    return employee


@router.get("", response_model=EmployeeListResponse)
async def list_employees(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """List all employees (Admin/HR only)"""
    employees, total = await EmployeeService.list_all(db, skip, limit)
    return EmployeeListResponse(
        employees=employees,
        total=total
    )


@router.get("/me", response_model=EmployeeResponse)
async def get_my_profile(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Get current user's profile"""
    employee = await EmployeeService.get_by_id(db, current_user["user_id"])
    if not employee:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found. Please contact HR."
        )
    return employee


@router.patch("/me", response_model=EmployeeResponse)
async def update_my_profile(
    data: EmployeeUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Update current user's profile (limited fields)"""
    employee = await EmployeeService.update(
        db, current_user["user_id"], data, is_admin=False
    )
    return employee


@router.get("/{employee_id}", response_model=EmployeeResponse)
async def get_employee(
    employee_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Get employee by ID"""
    # Employees can only view their own profile
    if current_user["role"] in ["employee"] and current_user["user_id"] != employee_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied"
        )

    employee = await EmployeeService.get_by_id(db, employee_id)
    if not employee:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Employee not found"
        )
    return employee


@router.put("/{employee_id}", response_model=EmployeeResponse)
async def update_employee(
    employee_id: str,
    data: EmployeeAdminUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """Update any employee (Admin/HR only)"""
    employee = await EmployeeService.update(db, employee_id, data, is_admin=True)
    return employee


@router.delete("/{employee_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_employee(
    employee_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin"))
):
    """Delete employee (Admin only)"""
    await EmployeeService.delete(db, employee_id)
