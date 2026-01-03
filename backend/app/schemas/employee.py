from pydantic import BaseModel
from typing import Optional
from datetime import date, time
from uuid import UUID


# ========== Employee Schemas ==========
class EmployeeCreate(BaseModel):
    employee_id: str
    email: str
    full_name: str
    phone: Optional[str] = None
    department: Optional[str] = None
    designation: Optional[str] = None
    hire_date: date
    salary: Optional[float] = None


class EmployeeResponse(BaseModel):
    id: int
    employee_id: str
    email: str
    full_name: str
    phone: Optional[str]
    department: Optional[str]
    designation: Optional[str]
    hire_date: date
    salary: Optional[float]
    
    model_config = {"from_attributes": True}


# ========== Attendance Schemas ==========
class AttendanceCreate(BaseModel):
    user_id: UUID
    date: date
    check_in: Optional[time] = None
    check_out: Optional[time] = None
    status: str = "present"


class AttendanceResponse(BaseModel):
    id: int
    user_id: UUID
    date: date
    check_in: Optional[time]
    check_out: Optional[time]
    status: str
    
    model_config = {"from_attributes": True}


# ========== Leave Schemas ==========
class LeaveCreate(BaseModel):
    user_id: UUID
    leave_type: str
    start_date: date
    end_date: date
    reason: str


class LeaveResponse(BaseModel):
    id: int
    user_id: UUID
    leave_type: str
    start_date: date
    end_date: date
    reason: str
    status: str
    admin_comments: Optional[str]
    
    model_config = {"from_attributes": True}


# ========== Payroll Schemas ==========
class PayrollCreate(BaseModel):
    user_id: UUID
    month: int
    year: int
    base_salary: float
    bonus: float = 0
    deductions: float = 0


class PayrollResponse(BaseModel):
    id: int
    user_id: UUID
    month: int
    year: int
    base_salary: float
    bonus: float
    deductions: float
    net_salary: float
    
    model_config = {"from_attributes": True}
