from fastapi import APIRouter, Depends, Query, status, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.schemas.leave import (
    LeaveRequestCreate, LeaveRequestUpdate,
    LeaveRequestResponse, LeaveListResponse
)
from app.services.leave_service import LeaveService
from app.services.employee_service import EmployeeService
from app.models.leave import LeaveStatus

router = APIRouter(prefix="/leave", tags=["leave"])


@router.post("", response_model=LeaveRequestResponse, status_code=status.HTTP_201_CREATED)
async def create_leave_request(
    data: LeaveRequestCreate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Create a new leave request"""
    leave = await LeaveService.create_request(db, current_user["user_id"], data)
    return leave


@router.get("/my", response_model=LeaveListResponse)
async def get_my_leaves(
    status_filter: LeaveStatus | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Get my leave requests"""
    leaves = await LeaveService.get_employee_leaves(
        db, current_user["user_id"], status_filter
    )

    pending_count = sum(1 for l in leaves if l.status == LeaveStatus.PENDING)

    return LeaveListResponse(
        requests=leaves,
        total=len(leaves),
        pending=pending_count
    )


@router.get("", response_model=LeaveListResponse)
async def get_all_leave_requests(
    status_filter: LeaveStatus | None = None,
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """Get all leave requests (Admin/HR only)"""
    leaves, total = await LeaveService.get_all_leaves(db, status_filter, skip, limit)
    pending = await LeaveService.get_pending_count(db)

    return LeaveListResponse(
        requests=leaves,
        total=total,
        pending=pending
    )


@router.put("/{leave_id}", response_model=LeaveRequestResponse)
async def update_leave_request(
    leave_id: str,
    data: LeaveRequestUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """Approve or reject leave request (Admin/HR only)"""
    leave = await LeaveService.update_request(
        db, leave_id, data, current_user["user_id"]
    )
    return leave


@router.delete("/{leave_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_leave_request(
    leave_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Delete my pending leave request"""
    await LeaveService.delete_request(db, leave_id, current_user["user_id"])
