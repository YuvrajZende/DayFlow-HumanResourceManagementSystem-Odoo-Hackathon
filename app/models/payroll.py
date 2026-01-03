from datetime import date
from sqlalchemy import Column, String, Date, Numeric, ForeignKey, Integer
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import TimestampMixin


class Payroll(Base, TimestampMixin):
    __tablename__ = "payrolls"

    id = Column(String(36), primary_key=True)
    employee_id = Column(Integer, ForeignKey("employees.id", ondelete="CASCADE"), nullable=False, unique=True)

    # Salary structure
    basic_salary = Column(Numeric(12, 2), nullable=False)
    housing_allowance = Column(Numeric(12, 2), default=0)
    transport_allowance = Column(Numeric(12, 2), default=0)
    other_allowances = Column(Numeric(12, 2), default=0)

    # Deductions
    tax_deduction = Column(Numeric(12, 2), default=0)
    insurance_deduction = Column(Numeric(12, 2), default=0)
    other_deductions = Column(Numeric(12, 2), default=0)

    # Net salary
    net_salary = Column(Numeric(12, 2), nullable=False)

    # Effective date
    effective_date = Column(Date, nullable=False)

    # Relationship
    employee = relationship("Employee", back_populates="payroll")
