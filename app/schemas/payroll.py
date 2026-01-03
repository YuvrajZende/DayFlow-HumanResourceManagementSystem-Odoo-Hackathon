from datetime import date
from pydantic import BaseModel, ConfigDict, field_validator
from decimal import Decimal


class PayrollBase(BaseModel):
    basic_salary: float
    housing_allowance: float = 0
    transport_allowance: float = 0
    other_allowances: float = 0
    tax_deduction: float = 0
    insurance_deduction: float = 0
    other_deductions: float = 0
    effective_date: date

    @field_validator('basic_salary', 'housing_allowance', 'transport_allowance',
                     'other_allowances', 'tax_deduction', 'insurance_deduction',
                     'other_deductions')
    @classmethod
    def validate_non_negative(cls, v):
        if v < 0:
            raise ValueError('amount cannot be negative')
        return v


class PayrollCreate(PayrollBase):
    employee_id: int

    @property
    def net_salary(self) -> float:
        total_allowances = self.housing_allowance + self.transport_allowance + self.other_allowances
        total_deductions = self.tax_deduction + self.insurance_deduction + self.other_deductions
        return self.basic_salary + total_allowances - total_deductions


class PayrollUpdate(PayrollBase):
    pass


class PayrollResponse(PayrollBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    employee_id: int
    net_salary: float


class EmployeePayrollResponse(BaseModel):
    """Payroll info for a single employee"""
    employee_id: int
    employee_name: str
    payroll: PayrollResponse
