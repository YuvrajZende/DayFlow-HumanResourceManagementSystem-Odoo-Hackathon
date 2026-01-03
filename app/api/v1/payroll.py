from fastapi import APIRouter

router = APIRouter(prefix="/payroll", tags=["payroll"])


@router.get("/health")
async def health():
    """Payroll module health check endpoint"""
    return {"status": "payroll module ready"}
