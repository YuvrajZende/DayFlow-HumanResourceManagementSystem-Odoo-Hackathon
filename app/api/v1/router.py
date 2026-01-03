"""API v1 Router - aggregates all v1 endpoints"""
from fastapi import APIRouter

from app.api.v1 import employees, attendance, leave, payroll

api_router = APIRouter(prefix="/v1")

# Include all module routers
api_router.include_router(employees.router)
api_router.include_router(attendance.router)
api_router.include_router(leave.router)
api_router.include_router(payroll.router)
