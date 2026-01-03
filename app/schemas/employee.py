from datetime import date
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
    phone: str | None = None
    address: str | None = None
    profile_picture_url: str | None = None


class EmployeeAdminUpdate(EmployeeCreate):
    """Admin can update all fields"""
    pass


class EmployeeResponse(EmployeeBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    date_of_birth: date | None
    phone: str | None
    address: str | None
    profile_picture_url: str | None
    created_at: date

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}"


class EmployeeListResponse(BaseModel):
    employees: list[EmployeeResponse]
    total: int
