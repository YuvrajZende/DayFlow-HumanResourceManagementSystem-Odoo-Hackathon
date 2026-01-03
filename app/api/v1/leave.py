"""
Leave Management API Routes.

This module provides endpoints for leave request management including
submitting requests, approvals, and leave record CRUD operations.
"""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
import logging

from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.schemas.leave import (
    LeaveRequestCreate, LeaveRequestUpdate,
    LeaveRequestResponse, LeaveListResponse
)
from app.services.leave_service import LeaveService
from app.models.leave import LeaveStatus

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/leave", tags=["leave"])


@router.get("/health")
async def health():
    """Leave module health check endpoint"""
    return {"status": "leave module ready"}


@router.post("", response_model=LeaveRequestResponse, status_code=status.HTTP_201_CREATED)
async def create_leave_request(
    data: LeaveRequestCreate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Create a new leave request.

    Creates a leave request with the specified type, dates, and remarks.
    The request will be in 'pending' status and requires approval.
    """
    logger.info(f"Leave request created by user: {current_user['user_id']}, type: {data.leave_type}")
    leave = await LeaveService.create_request(db, current_user["user_id"], data)
    return leave


@router.get("/my", response_model=LeaveListResponse)
async def get_my_leaves(
    status_filter: LeaveStatus = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get my leave requests.

    Returns all leave requests for the current user.
    Can optionally filter by status.
    """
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
    status_filter: LeaveStatus = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Get all leave requests (Admin/HR only).

    Returns all leave requests with optional status filter.
    Used for dashboard and approval workflows.
    """
    logger.info(f"Get all leave requests by: {current_user['user_id']}")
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
    """
    Approve or reject leave request (Admin/HR only).

    Updates the status of a pending leave request.
    If rejecting, a reason must be provided.
    """
    logger.info(f"Leave request {leave_id}: {data.status.value} by {current_user['user_id']}")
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
    """
    Delete my pending leave request.

    Allows users to cancel their own pending leave requests.
    Cannot delete approved or rejected requests.
    """
    logger.info(f"Delete leave request {leave_id} by: {current_user['user_id']}")
    await LeaveService.delete_request(db, leave_id, current_user["user_id"])
