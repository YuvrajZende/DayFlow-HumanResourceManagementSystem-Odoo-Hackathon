from datetime import date
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func
from fastapi import HTTPException, status
import uuid
import logging

from app.models.leave import LeaveRequest, LeaveType, LeaveStatus
from app.schemas.leave import LeaveRequestCreate, LeaveRequestUpdate

logger = logging.getLogger(__name__)


class LeaveService:
    """Business logic for leave management"""

    @staticmethod
    async def get_by_id(db: AsyncSession, leave_id: str) -> LeaveRequest | None:
        from sqlalchemy.orm import selectinload
        result = await db.execute(
            select(LeaveRequest)
            .options(selectinload(LeaveRequest.employee))
            .where(LeaveRequest.id == leave_id)
        )
        return result.scalar_one_or_none()

    @staticmethod
    async def get_employee_leaves(
        db: AsyncSession,
        employee_id: str,
        status_filter: LeaveStatus | None = None
    ) -> list[LeaveRequest]:
        from sqlalchemy.orm import selectinload
        query = select(LeaveRequest).options(selectinload(LeaveRequest.employee)).where(LeaveRequest.employee_id == employee_id)

        if status_filter:
            query = query.where(LeaveRequest.status == status_filter)

        query = query.order_by(LeaveRequest.created_at.desc())

        result = await db.execute(query)
        return list(result.scalars().all())

    @staticmethod
    async def get_all_leaves(
        db: AsyncSession,
        status_filter: LeaveStatus | None = None,
        skip: int = 0,
        limit: int = 100
    ) -> tuple[list[LeaveRequest], int]:
        from sqlalchemy.orm import selectinload
        query = select(LeaveRequest).options(selectinload(LeaveRequest.employee))

        if status_filter:
            query = query.where(LeaveRequest.status == status_filter)

        # Get total count
        count_query = select(func.count()).select_from(select(LeaveRequest).subquery())
        count_result = await db.execute(count_query)
        total = count_result.scalar() or 0

        # Get paginated results
        query = query.offset(skip).limit(limit).order_by(LeaveRequest.created_at.desc())
        result = await db.execute(query)
        leaves = list(result.scalars().all())

        return leaves, total

    @staticmethod
    async def get_pending_count(db: AsyncSession) -> int:
        result = await db.execute(
            select(func.count())
            .where(LeaveRequest.status == LeaveStatus.PENDING)
        )
        return result.scalar() or 0

    @staticmethod
    async def create_request(
        db: AsyncSession,
        employee_id: str,
        data: LeaveRequestCreate
    ) -> LeaveRequest:
        # Validate dates
        if data.end_date < data.start_date:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="End date cannot be before start date"
            )

        leave_request = LeaveRequest(
            id=str(uuid.uuid4()),
            employee_id=employee_id,
            **data.model_dump()
        )

        db.add(leave_request)
        await db.flush()
        
        # Reload with employee relationship
        from sqlalchemy.orm import selectinload
        result = await db.execute(
            select(LeaveRequest)
            .options(selectinload(LeaveRequest.employee))
            .where(LeaveRequest.id == leave_request.id)
        )
        return result.scalar_one()

    @staticmethod
    async def update_request(
        db: AsyncSession,
        leave_id: str,
        data: LeaveRequestUpdate,
        approver_id: str
    ) -> LeaveRequest:
        leave = await LeaveService.get_by_id(db, leave_id)
        if not leave:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Leave request not found"
            )

        if leave.status != LeaveStatus.PENDING:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Can only update pending requests"
            )

        # Validate rejection reason
        if data.status == LeaveStatus.REJECTED and not data.rejection_reason:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Rejection reason is required when rejecting a leave request"
            )

        leave.status = data.status
        leave.approved_by = approver_id
        leave.approved_at = date.today()

        if data.status == LeaveStatus.REJECTED and data.rejection_reason:
            leave.rejection_reason = data.rejection_reason

        await db.flush()
        
        # Reload with employee relationship
        from sqlalchemy.orm import selectinload
        result = await db.execute(
            select(LeaveRequest)
            .options(selectinload(LeaveRequest.employee))
            .where(LeaveRequest.id == leave.id)
        )
        return result.scalar_one()

    @staticmethod
    async def delete_request(db: AsyncSession, leave_id: str, employee_id: str) -> None:
        leave = await LeaveService.get_by_id(db, leave_id)
        if not leave:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Leave request not found"
            )

        if leave.employee_id != employee_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Can only delete your own requests"
            )

        if leave.status != LeaveStatus.PENDING:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Can only delete pending requests"
            )

        await db.delete(leave)
        await db.flush()
