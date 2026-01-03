from datetime import date, datetime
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

    @field_validator('rejection_reason', mode='after')
    @classmethod
    def validate_rejection_reason(cls, v, info):
        # Get status from validated data - in Pydantic v2 model_post_init is better
        # but for now, skip strict validation - let service layer handle it
        return v


class EmployeeBasicInfo(BaseModel):
    """Basic employee info for embedding"""
    model_config = ConfigDict(from_attributes=True)
    id: int
    first_name: str
    last_name: str
    employee_id: str


class LeaveRequestResponse(LeaveRequestBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    employee_id: int
    status: LeaveStatus
    rejection_reason: str | None
    approved_by: int | None
    approved_at: date | None
    created_at: datetime
    employee: EmployeeBasicInfo | None = None  # Include employee data


class LeaveListResponse(BaseModel):
    requests: list[LeaveRequestResponse]
    total: int
    pending: int  # Count of pending requests
