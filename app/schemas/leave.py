from datetime import date
from pydantic import BaseModel, ConfigDict, field_validator
from app.models.leave import LeaveType, LeaveStatus


class LeaveRequestBase(BaseModel):
    leave_type: LeaveType
    start_date: date
    end_date: date
    remarks: str | None = None

    @field_validator('end_date')
    @classmethod
    def validate_date_range(cls, v, info):
        if 'start_date' in info.data and v < info.data['start_date']:
            raise ValueError('end_date cannot be before start_date')
        return v


class LeaveRequestCreate(LeaveRequestBase):
    pass


class LeaveRequestUpdate(BaseModel):
    """Admin update for approval/rejection"""
    status: LeaveStatus
    rejection_reason: str | None = None

    @field_validator('rejection_reason')
    @classmethod
    def validate_rejection_reason(cls, v, info):
        if info.data.get('status') == LeaveStatus.REJECTED and not v:
            raise ValueError('rejection_reason is required when rejecting')
        return v


class LeaveRequestResponse(LeaveRequestBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    employee_id: str
    status: LeaveStatus
    rejection_reason: str | None
    approved_by: str | None
    approved_at: date | None
    created_at: date


class LeaveListResponse(BaseModel):
    requests: list[LeaveRequestResponse]
    total: int
    pending: int  # Count of pending requests
