from datetime import date, datetime
from pydantic import BaseModel, EmailStr, ConfigDict
from app.models.employee import EmployeeRole


class EmployeeBase(BaseModel):
    email: EmailStr
    employee_id: str
    first_name: str
    last_name: str
    role: EmployeeRole = EmployeeRole.EMPLOYEE
    department: str | None = None
    designation: str | None = None
    joining_date: date


class EmployeeCreate(EmployeeBase):
    date_of_birth: date | None = None
    phone: str | None = None
    address: str | None = None


class EmployeeUpdate(BaseModel):
    """Self-update - limited fields"""
    first_name: str | None = None
    last_name: str | None = None
    phone: str | None = None
    address: str | None = None
    profile_picture_url: str | None = None


class EmployeeAdminUpdate(BaseModel):
    """Admin can update any field - all optional"""
    email: EmailStr | None = None
    employee_id: str | None = None
    first_name: str | None = None
    last_name: str | None = None
    role: EmployeeRole | None = None
    department: str | None = None
    designation: str | None = None
    joining_date: date | None = None
    date_of_birth: date | None = None
    phone: str | None = None
    address: str | None = None
    is_active: bool | None = None


class EmployeeResponse(EmployeeBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    date_of_birth: date | None
    phone: str | None
    address: str | None
    profile_picture_url: str | None
    is_active: bool = True
    created_at: datetime

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}"


class EmployeeListResponse(BaseModel):
    employees: list[EmployeeResponse]
    total: int
