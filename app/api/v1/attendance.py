from fastapi import APIRouter

router = APIRouter(prefix="/attendance", tags=["attendance"])


@router.get("/health")
async def health():
    """Attendance module health check endpoint"""
    return {"status": "attendance module ready"}
