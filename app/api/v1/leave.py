from fastapi import APIRouter

router = APIRouter(prefix="/leave", tags=["leave"])


@router.get("/health")
async def health():
    """Leave module health check endpoint"""
    return {"status": "leave module ready"}
