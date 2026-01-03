# HRMS Backend - Complete Remediation Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans or superpowers:subagent-driven-development to implement this plan task-by-task.

**Goal:** Fix all critical issues found in code quality analysis and complete missing API implementations.

**Approach:** Address issues by priority - Critical first, then High, Medium, Low.

**Estimated Time:** 20-30 hours for complete implementation.

---

## Task 1: Fix Clerk JWT Authentication (CRITICAL)

**Priority:** CRITICAL
**Estimated Time:** 1 hour
**Files to Modify:**
- `app/core/security.py` (Complete rewrite of verify_clerk_token)
- `requirements.txt` (Add PyJWT and cryptography)

**Step 1: Update requirements.txt**

Add proper JWT libraries:
```txt
# Add these lines to requirements.txt:
pyjwt[crypto]==2.9.0
cryptography==42.0.0
```

**Step 2: Completely rewrite app/core/security.py**

```python
from jose import jwt, JWTError
from jose.exceptions import JWSError, ExpiredSignatureError
from fastapi import HTTPException, status, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from typing import Dict, Any
import requests
from app.core.config import get_settings

settings = get_settings()
security = HTTPBearer()

# Cache JWKS to avoid fetching on every request
_jwks_cache: Dict[str, Any] = None


def get_clerk_jwks() -> Dict[str, Any]:
    """Fetch JWKS from Clerk"""
    global _jwks_cache

    # Return cached JWKS if available
    if _jks_cache:
        return _jwks_cache

    try:
        # Build JWKS URL from issuer
        issuer_url = settings.CLERK_JWT_ISSUER.rstrip('/')
        jwks_url = f"{issuer_url}/.well-known/jwks.json"

        response = requests.get(jwks_url, timeout=5)
        response.raise_for_status()

        _jks_cache = response.json()
        return _jks_cache

    except requests.RequestException as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to fetch Clerk JWKS"
        )


def verify_clerk_token(credentials: HTTPAuthorizationCredentials = Depends(security)) -> Dict[str, Any]:
    """
    Verify Clerk JWT token using JWKS.

    Args:
        credentials: HTTP Bearer token from Authorization header

    Returns:
        Decoded JWT payload with user info

    Raises:
        HTTPException 401: If token is invalid or expired
        HTTPException 500: If JWKS fetch fails
    """
    token = credentials.credentials
    jwks = get_clerk_jwks()

    try:
        # Get the unverified header to find the key ID
        header = jwt.get_unverified_header(token)
        kid = header.get("kid")

        if not kid:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token missing key ID"
            )

        # Find the matching key in JWKS
        rsa_key = None
        for key in jwks.get("keys", []):
            if key.get("kid") == kid:
                rsa_key = {
                    "kty": key["kty"],
                    "kid": key["kid"],
                    "use": key["use"],
                    "n": key["n"],
                    "e": key["e"]
                }
                break

        if not rsa_key:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Unable to find a signing key that matches"
            )

        # Verify and decode the token
        payload = jwt.decode(
            token,
            rsa_key,
            algorithms=["RS256"],
            audience=["api-at-your-domain"],  # Replace with your Clerk app audience
            issuer=settings.CLERK_JWT_ISSUER
        )

        # Verify issuer
        if payload.get("iss") != settings.CLERK_JWT_ISSUER:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token issuer"
            )

        return payload

    except ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has expired"
        )
    except JWTError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token"
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token verification failed"
        )


async def get_current_user(payload: Dict[str, Any] = Depends(verify_clerk_token)) -> Dict[str, Any]:
    """
    Extract current user from verified JWT payload.

    Returns:
        Dict with user_id, email, and role from public_metadata
    """
    # Clerk stores user ID in 'sub' claim
    user_id = payload.get("sub")

    # Email is in 'email' claim for newer Clerk versions
    email = payload.get("email") or payload.get("primary_email")

    # Role is stored in public_metadata
    public_metadata = payload.get("public_metadata", {})
    role = public_metadata.get("role", "employee")

    return {
        "user_id": user_id,
        "email": email,
        "role": role
    }


def require_role(*roles: str):
    """
    Dependency factory to require specific user roles.

    Usage:
        @app.get("/admin")
        async def admin_endpoint(user: Dict = Depends(require_role("admin", "hr"))):
            ...

    Args:
        *roles: Allowed role names

    Returns:
        Dependency function that checks role
    """
    async def role_checker(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
        if current_user["role"] not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Required role: {', '.join(roles)}"
            )
        return current_user

    return role_checker
```

**Step 3: Test the authentication**

```bash
python -c "from app.core.security import verify_clerk_token; print('✓ Security module loaded')"
```

**Step 4: Commit**

```bash
git add requirements.txt app/core/security.py
git commit -m "fix: implement proper Clerk JWKS verification for JWT authentication"
```

---

## Task 2: Implement Attendance API Routes (CRITICAL)

**Priority:** CRITICAL
**Estimated Time:** 1.5 hours
**File to Modify:** `app/api/v1/attendance.py`

**Step 1: Read existing service layer**

Verify `app/services/attendance_service.py` exists and is complete.

**Step 2: Replace app/api/v1/attendance.py with full implementation**

```python
from datetime import date, timedelta
from fastapi import APIRouter, Depends, Query, status, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.schemas.attendance import (
    AttendanceCreate, AttendanceCheckIn, AttendanceCheckOut,
    AttendanceResponse, EmployeeAttendanceResponse
)
from app.services.attendance_service import AttendanceService
from app.services.employee_service import EmployeeService

router = APIRouter(prefix="/attendance", tags=["attendance"])


@router.post("/check-in", response_model=AttendanceResponse)
async def check_in(
    data: AttendanceCheckIn | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Check in for the day.

    Creates a new attendance record for the current user.
    Can only check in once per day.
    """
    check_in_data = data or AttendanceCheckIn()
    attendance = await AttendanceService.check_in(
        db, current_user["user_id"], check_in_data
    )
    return attendance


@router.post("/check-out", response_model=AttendanceResponse)
async def check_out(
    data: AttendanceCheckOut | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Check out for the day.

    Updates today's attendance record with check-out time and
    calculates hours worked.
    """
    check_out_data = data or AttendanceCheckOut()
    attendance = await AttendanceService.check_out(
        db, current_user["user_id"], check_out_data
    )
    return attendance


@router.get("/my", response_model=EmployeeAttendanceResponse)
async def get_my_attendance(
    start_date: date | None = None,
    end_date: date | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get my attendance records.

    Returns attendance records for the current user within the
    specified date range. Defaults to last 30 days.
    """
    if not start_date:
        start_date = date.today() - timedelta(days=30)
    if not end_date:
        end_date = date.today()

    attendances = await AttendanceService.get_employee_attendance(
        db, current_user["user_id"], start_date, end_date
    )

    employee = await EmployeeService.get_by_id(db, current_user["user_id"])

    return EmployeeAttendanceResponse(
        employee_id=current_user["user_id"],
        employee_name=employee.full_name if employee else "Unknown",
        attendances=attendances,
        period_start=start_date,
        period_end=end_date
    )


@router.get("", response_model=list[AttendanceResponse])
async def get_all_attendance(
    start_date: date = Query(..., description="Start date filter"),
    end_date: date = Query(..., description="End date filter"),
    employee_id: str | None = None,
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(100, ge=1, le=1000, description="Number of records to return"),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Get all attendance records (Admin/HR only).

    Supports filtering by employee and date range.
    """
    if employee_id:
        attendances = await AttendanceService.get_employee_attendance(
            db, employee_id, start_date, end_date
        )
        return attendances

    attendances, _ = await AttendanceService.get_all_attendance(
        db, start_date, end_date, skip, limit
    )
    return attendances


@router.post("/{employee_id}", response_model=AttendanceResponse, status_code=status.HTTP_201_CREATED)
async def create_attendance(
    employee_id: str,
    data: AttendanceCreate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Create attendance record manually (Admin/HR only).

    Allows creating or overriding attendance records for any employee.
    """
    attendance = await AttendanceService.create_attendance(db, employee_id, data)
    return attendance


@router.put("/{attendance_id}", response_model=AttendanceResponse)
async def update_attendance(
    attendance_id: str,
    data: AttendanceCreate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Update attendance record (Admin/HR only).

    Allows modifying attendance records.
    """
    attendance = await AttendanceService.update_attendance(db, attendance_id, data)
    return attendance


@router.delete("/{attendance_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_attendance(
    attendance_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin"))
):
    """
    Delete attendance record (Admin only).
    """
    await AttendanceService.delete_attendance(db, attendance_id)
```

**Step 3: Verify imports and fix any issues**

```bash
python -c "from app.api.v1.attendance import router; print('✓ Attendance router loaded')"
```

**Step 4: Commit**

```bash
git add app/api/v1/attendance.py
git commit -m "feat: implement all attendance API endpoints"
```

---

## Task 3: Implement Leave Management API Routes (CRITICAL)

**Priority:** CRITICAL
**Estimated Time:** 1 hour
**File to Modify:** `app/api/v1/leave.py`

**Step 1: Replace app/api/v1/leave.py with full implementation**

```python
from fastapi import APIRouter, Depends, Query, status, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.schemas.leave import (
    LeaveRequestCreate, LeaveRequestUpdate,
    LeaveRequestResponse, LeaveListResponse
)
from app.services.leave_service import LeaveService
from app.services.employee_service import EmployeeService
from app.models.leave import LeaveStatus

router = APIRouter(prefix="/leave", tags=["leave"])


@router.post("", response_model=LeaveRequestResponse, status_code=status.HTTP_201_CREATED)
async def create_leave_request(
    data: LeaveRequestCreate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Create a new leave request.

    Creates a leave request with the specified type, dates, and remarks.
    The request will be in 'pending' status and requires approval.
    """
    leave = await LeaveService.create_request(db, current_user["user_id"], data)
    return leave


@router.get("/my", response_model=LeaveListResponse)
async def get_my_leaves(
    status_filter: LeaveStatus | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get my leave requests.

    Returns all leave requests for the current user.
    Can optionally filter by status.
    """
    leaves = await LeaveService.get_employee_leaves(
        db, current_user["user_id"], status_filter
    )

    pending_count = sum(1 for l in leaves if l.status == LeaveStatus.PENDING)

    return LeaveListResponse(
        requests=leaves,
        total=len(leaves),
        pending=pending_count
    )


@router.get("", response_model=LeaveListResponse)
async def get_all_leave_requests(
    status_filter: LeaveStatus | None = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Get all leave requests (Admin/HR only).

    Returns all leave requests with optional status filter.
    Used for dashboard and approval workflows.
    """
    leaves, total = await LeaveService.get_all_leaves(db, status_filter, skip, limit)
    pending = await LeaveService.get_pending_count(db)

    return LeaveListResponse(
        requests=leaves,
        total=total,
        pending=pending
    )


@router.put("/{leave_id}", response_model=LeaveRequestResponse)
async def update_leave_request(
    leave_id: str,
    data: LeaveRequestUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Approve or reject leave request (Admin/HR only).

    Updates the status of a pending leave request.
    If rejecting, a reason must be provided.
    """
    leave = await LeaveService.update_request(
        db, leave_id, data, current_user["user_id"]
    )
    return leave


@router.delete("/{leave_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_leave_request(
    leave_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Delete my pending leave request.

    Allows users to cancel their own pending leave requests.
    Cannot delete approved or rejected requests.
    """
    await LeaveService.delete_request(db, leave_id, current_user["user_id"])
```

**Step 2: Verify imports**

```bash
python -c "from app.api.v1.leave import router; print('✓ Leave router loaded')"
```

**Step 3: Commit**

```bash
git add app/api/v1/leave.py
git commit -m "feat: implement all leave management API endpoints"
```

---

## Task 4: Implement Payroll API Routes (CRITICAL)

**Priority:** CRITICAL
**Estimated Time:** 1 hour
**File to Modify:** `app/api/v1/payroll.py`

**Step 1: Replace app/api/v1/payroll.py with full implementation**

```python
from fastapi import APIRouter, Depends, Query, status, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.schemas.payroll import (
    PayrollCreate, PayrollUpdate, PayrollResponse,
    EmployeePayrollResponse
)
from app.services.payroll_service import PayrollService
from app.services.employee_service import EmployeeService

router = APIRouter(prefix="/payroll", tags=["payroll"])


@router.post("", response_model=PayrollResponse, status_code=status.HTTP_201_CREATED)
async def create_payroll(
    data: PayrollCreate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Create payroll record for employee (Admin/HR only).

    Creates a new payroll record with automatic net_salary calculation.
    Each employee can only have one payroll record.
    """
    payroll = await PayrollService.create_payroll(db, data)
    return payroll


@router.get("/my", response_model=EmployeePayrollResponse)
async def get_my_payroll(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get my payroll information (read-only for employees).

    Returns the current user's payroll details including
    salary structure and net salary.
    """
    payroll = await PayrollService.get_by_employee_id(db, current_user["user_id"])
    if not payroll:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payroll information not found"
        )

    employee = await EmployeeService.get_by_id(db, current_user["user_id"])

    return EmployeePayrollResponse(
        employee_id=current_user["user_id"],
        employee_name=employee.full_name if employee else "Unknown",
        payroll=payroll
    )


@router.get("", response_model=list[PayrollResponse])
async def get_all_payrolls(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=1000),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Get all payroll records (Admin/HR only).

    Returns all payroll records with pagination support.
    """
    payrolls, _ = await PayrollService.get_all_payrolls(db, skip, limit)
    return payrolls


@router.get("/{employee_id}", response_model=EmployeePayrollResponse)
async def get_employee_payroll(
    employee_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Get payroll for specific employee (Admin/HR only).

    Returns payroll details for the specified employee.
    """
    payroll = await PayrollService.get_by_employee_id(db, employee_id)
    if not payroll:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payroll not found for employee"
        )

    employee = await EmployeeService.get_by_id(db, employee_id)

    return EmployeePayrollResponse(
        employee_id=employee_id,
        employee_name=employee.full_name if employee else "Unknown",
        payroll=payroll
    )


@router.put("/{employee_id}", response_model=PayrollResponse)
async def update_payroll(
    employee_id: str,
    data: PayrollUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    """
    Update payroll record (Admin/HR only).

    Updates payroll details and automatically recalculates net_salary.
    """
    payroll = await PayrollService.update_payroll(db, employee_id, data)
    return payroll


@router.delete("/{employee_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_payroll(
    employee_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin"))
):
    """
    Delete payroll record (Admin only).

    Permanently deletes the payroll record for the specified employee.
    """
    await PayrollService.delete_payroll(db, employee_id)
```

**Step 2: Verify imports**

```bash
python -c "from app.api.v1.payroll import router; print('✓ Payroll router loaded')"
```

**Step 3: Commit**

```bash
git add app/api/v1/payroll.py
git commit -m "feat: implement all payroll API endpoints"
```

---

## Task 5: Add Global Exception Handler (CRITICAL)

**Priority:** CRITICAL
**Estimated Time:** 30 minutes
**File to Modify:** `app/main.py`

**Step 1: Add logging and exception handler to app/main.py**

```python
from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
import logging

from app.core.config import get_settings

settings = get_settings()

# Configure logging
logging.basicConfig(
    level=logging.INFO if not settings.DEBUG else logging.DEBUG,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    debug=settings.DEBUG
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Global exception handler for unhandled exceptions"""
    logger.error(f"Unhandled exception: {exc}", exc_info=True)

    # Don't expose internal errors in production
    if settings.DEBUG:
        detail = str(exc)
    else:
        detail = "An internal server error occurred"

    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": detail}
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Handler for Pydantic validation errors"""
    logger.warning(f"Validation error: {exc}")

    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "detail": "Validation error",
            "errors": exc.errors()
        }
    )


@app.get("/")
async def root():
    return {
        "message": "HRMS API",
        "version": settings.APP_VERSION,
        "docs": "/docs",
        "redoc": "/redoc"
    }


@app.get("/health")
async def health():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "version": settings.APP_VERSION
    }


# Include routers
from app.api.v1.router import api_router
app.include_router(api_router, prefix="/api")


# Startup event
@app.on_event("startup")
async def startup_event():
    """Log application startup"""
    logger.info(f"{settings.APP_NAME} v{settings.APP_VERSION} starting up...")


# Shutdown event
@app.on_event("shutdown")
async def shutdown_event():
    """Log application shutdown"""
    logger.info(f"{settings.APP_NAME} shutting down...")
```

**Step 2: Verify the server starts**

```bash
python -c "from app.main import app; print('✓ Application loaded')"
```

**Step 3: Commit**

```bash
git add app/main.py
git commit -m "feat: add global exception handler and logging"
```

---

## Task 6: Fix Inefficient Count Queries (HIGH)

**Priority:** HIGH
**Estimated Time:** 45 minutes
**Files to Modify:**
- `app/services/employee_service.py`
- `app/services/attendance_service.py`
- `app/services/payroll_service.py`

**Step 1: Fix employee_service.py**

Replace the inefficient count query (lines 47-49):

```python
# OLD CODE (inefficient):
count_result = await db.execute(select(Employee))
total = len(count_result.scalars().all())

# NEW CODE (efficient):
from sqlalchemy import func

count_result = await db.execute(select(func.count()).select_from(Employee))
total = count_result.scalar() or 0
```

**Step 2: Fix attendance_service.py**

Replace the count query in `get_all_attendance` method (lines 66-74):

```python
# OLD CODE:
count_result = await db.execute(
    select(Attendance).where(
        and_(
            Attendance.date >= start_date,
            Attendance.date <= end_date
        )
    )
)
total = len(count_result.scalars().all())

# NEW CODE:
from sqlalchemy import func, and_

count_result = await db.execute(
    select(func.count()).select_from(
        select(Attendance).where(
            and_(
                Attendance.date >= start_date,
                Attendance.date <= end_date
            )
        ).subquery()
    )
)
total = count_result.scalar() or 0
```

**Step 3: Fix payroll_service.py**

Replace the count query (lines 53-55):

```python
# OLD CODE:
count_result = await db.execute(select(Payroll))
total = len(count_result.scalars().all())

# NEW CODE:
from sqlalchemy import func

count_result = await db.execute(select(func.count()).select_from(Payroll))
total = count_result.scalar() or 0
```

**Step 4: Verify changes**

```bash
python -c "from app.services.employee_service import EmployeeService; print('✓ EmployeeService loads')"
python -c "from app.services.attendance_service import AttendanceService; print('✓ AttendanceService loads')"
python -c "from app.services.payroll_service import PayrollService; print('✓ PayrollService loads')"
```

**Step 5: Commit**

```bash
git add app/services/employee_service.py app/services/attendance_service.py app/services/payroll_service.py
git commit -m "perf: replace inefficient count queries with func.count()"
```

---

## Task 7: Add Rate Limiting (HIGH)

**Priority:** HIGH
**Estimated Time:** 1 hour
**Files to Modify:**
- `requirements.txt`
- `app/main.py`

**Step 1: Add slowapi to requirements.txt**

```txt
# Add this line:
slowapi==0.1.9
```

**Step 2: Add rate limiting middleware to app/main.py**

```python
from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
import logging

from app.core.config import get_settings

settings = get_settings()

# Configure logging
logging.basicConfig(
    level=logging.INFO if not settings.DEBUG else logging.DEBUG,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)

# Initialize rate limiter
limiter = Limiter(key_func=get_remote_address)
app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    debug=settings.DEBUG
)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """Global exception handler for unhandled exceptions"""
    logger.error(f"Unhandled exception: {exc}", exc_info=True)

    if settings.DEBUG:
        detail = str(exc)
    else:
        detail = "An internal server error occurred"

    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": detail}
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """Handler for Pydantic validation errors"""
    logger.warning(f"Validation error: {exc}")

    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "detail": "Validation error",
            "errors": exc.errors()
        }
    )


@app.get("/", tags=["root"])
@limiter.limit("60/minute")
async def root(request: Request):
    return {
        "message": "HRMS API",
        "version": settings.APP_VERSION,
        "docs": "/docs",
        "redoc": "/redoc"
    }


@app.get("/health", tags=["health"])
@limiter.limit("120/minute")
async def health(request: Request):
    """Health check endpoint"""
    return {
        "status": "healthy",
        "version": settings.APP_VERSION
    }


# Include routers
from app.api.v1.router import api_router
app.include_router(api_router, prefix="/api")


# Startup event
@app.on_event("startup")
async def startup_event():
    """Log application startup"""
    logger.info(f"{settings.APP_NAME} v{settings.APP_VERSION} starting up...")


# Shutdown event
@app.on_event("shutdown")
async def shutdown_event():
    """Log application shutdown"""
    logger.info(f"{settings.APP_NAME} shutting down...")
```

**Step 3: Install and test**

```bash
pip install slowapi==0.1.9
python -c "from app.main import app; print('✓ Rate limiting configured')"
```

**Step 4: Commit**

```bash
git add requirements.txt app/main.py
git commit -m "feat: add rate limiting with slowapi"
```

---

## Task 8: Add Logging Throughout (HIGH)

**Priority:** HIGH
**Estimated Time:** 1.5 hours
**Files to Modify:**
- All service files
- All API route files

**Step 1: Add logging to employee_service.py**

Add at the top of the file:
```python
import logging

logger = logging.getLogger(__name__)
```

Add logging to key operations:
```python
@staticmethod
async def create(db: AsyncSession, data: EmployeeCreate) -> Employee:
    logger.info(f"Creating employee: {data.email}")
    # ... existing code ...
    logger.info(f"Employee created successfully: {employee.id}")
    return employee

@staticmethod
async def delete(db: AsyncSession, employee_id: str) -> None:
    logger.warning(f"Deleting employee: {employee_id}")
    # ... existing code ...
    logger.info(f"Employee deleted: {employee_id}")
```

**Step 2: Add logging to attendance_service.py**

```python
import logging

logger = logging.getLogger(__name__)

# Add to check_in:
logger.info(f"Check-in: user={employee_id}, time={check_in_time}")

# Add to check_out:
logger.info(f"Check-out: user={employee_id}, hours={hours_worked}")
```

**Step 3: Add logging to leave_service.py**

```python
import logging

logger = logging.getLogger(__name__)

# Add to create_request:
logger.info(f"Leave request created: user={employee_id}, type={data.leave_type}, dates={data.start_date} to {data.end_date}")

# Add to update_request:
logger.info(f"Leave request {leave_id}: {data.status.value} by {approver_id}")
```

**Step 4: Add logging to payroll_service.py**

```python
import logging

logger = logging.getLogger(__name__)

# Add to create_payroll:
logger.info(f"Payroll created: employee={data.employee_id}, net_salary={net_salary}")

# Add to update_payroll:
logger.info(f"Payroll updated: employee={employee_id}")
```

**Step 5: Add logging to API routes**

Add request logging to each router:
```python
import logging

logger = logging.getLogger(__name__)

@router.post("/check-in", response_model=AttendanceResponse)
async def check_in(
    data: AttendanceCheckIn | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    logger.info(f"Check-in request from user: {current_user['user_id']}")
    # ... existing code ...
```

**Step 6: Commit**

```bash
git add app/services/ app/api/v1/
git commit -m "feat: add comprehensive logging throughout application"
```

---

## Task 9: Fix Race Condition in Check-In (HIGH)

**Priority:** HIGH
**Estimated Time:** 45 minutes
**File to Modify:** `app/services/attendance_service.py`

**Step 1: Add unique constraint to attendance model**

First, update `app/models/attendance.py` to add the constraint:

```python
from sqlalchemy import UniqueConstraint

class Attendance(Base, TimestampMixin):
    __tablename__ = "attendances"

    id = Column(String(36), primary_key=True)
    employee_id = Column(String(36), ForeignKey("employees.id", ondelete="CASCADE"), nullable=False)
    date = Column(Date, nullable=False, index=True)
    status = Column(Enum(AttendanceStatus), default=AttendanceStatus.PRESENT, nullable=False)

    # ... rest of fields ...

    # Relationship
    employee = relationship("Employee", back_populates="attendances")

    __table_args__ = (
        UniqueConstraint('employee_id', 'date', name='uq_employee_date'),
    )
```

**Step 2: Create migration for the constraint**

```bash
alembic revision -m "Add unique constraint on attendance (employee_id, date)"
```

**Step 3: Update the migration file to add the constraint**

Edit the generated migration to include:
```python
op.create_unique_constraint('uq_employee_date', 'attendances', ['employee_id', 'date'])
```

**Step 4: Apply migration**

```bash
alembic upgrade head
```

**Step 5: Update check_in method to handle constraint violation**

Edit `app/services/attendance_service.py`:

```python
@staticmethod
async def check_in(
    db: AsyncSession,
    employee_id: str,
    check_in_data: AttendanceCheckIn
) -> Attendance:
    today = date.today()
    check_in_time = check_in_data.check_in_time or datetime.now().time()

    attendance = Attendance(
        id=str(uuid.uuid4()),
        employee_id=employee_id,
        date=today,
        status=AttendanceStatus.PRESENT,
        check_in_time=check_in_time
    )

    try:
        db.add(attendance)
        await db.flush()
        await db.refresh(attendance)
        logger.info(f"Check-in successful: user={employee_id}, date={today}")
        return attendance
    except IntegrityError:
        await db.rollback()
        logger.warning(f"Duplicate check-in attempted: user={employee_id}, date={today}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Already checked in today"
        )
```

**Step 6: Commit**

```bash
git add app/models/attendance.py app/services/attendance_service.py alembic/versions/
git commit -m "fix: add unique constraint to prevent duplicate check-ins"
```

---

## Task 10: Add Pagination Limits (HIGH)

**Priority:** HIGH
**Estimated Time:** 30 minutes
**Files to Modify:**
- `app/api/v1/employees.py`
- `app/api/v1/attendance.py`
- `app/api/v1/leave.py`
- `app/api/v1/payroll.py`

**Step 1: Add Pydantic validator for limit**

Create `app/schemas/pagination.py`:
```python
from pydantic import BaseModel, Field, field_validator


class PaginationParams(BaseModel):
    """Reusable pagination parameters with validation"""
    skip: int = Field(default=0, ge=0, description="Number of records to skip")
    limit: int = Field(default=100, ge=1, le=1000, description="Number of records to return (max 1000)")
```

**Step 2: Update employees.py to use validated params**

```python
from app.schemas.pagination import PaginationParams

@router.get("", response_model=EmployeeListResponse)
async def list_employees(
    pagination: PaginationParams = Depends(),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    employees, total = await EmployeeService.list_all(
        db, pagination.skip, pagination.limit
    )
    return EmployeeListResponse(employees=employees, total=total)
```

**Step 3: Update attendance.py similarly**

```python
from app.schemas.pagination import PaginationParams

@router.get("", response_model=list[AttendanceResponse])
async def get_all_attendance(
    start_date: date = Query(...),
    end_date: date = Query(...),
    employee_id: str | None = None,
    pagination: PaginationParams = Depends(),
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(require_role("admin", "hr"))
):
    # ... use pagination.skip and pagination.limit ...
```

**Step 4: Update leave.py and payroll.py similarly**

**Step 5: Commit**

```bash
git add app/schemas/pagination.py app/api/v1/
git commit -m "feat: add validated pagination parameters with max limit"
```

---

## Task 11: Add Module and Class Docstrings (MEDIUM)

**Priority:** MEDIUM
**Estimated Time:** 2 hours
**Files to Modify:**
- All model files
- All schema files
- All service files

**Step 1: Add module docstrings to all files**

Example for `app/models/employee.py`:
```python
"""Employee database models.

This module defines the Employee model and related enums for the HRMS system.
The Employee model represents all employees in the system with their personal
information, job details, and roles.
"""

from datetime import date
# ... rest of imports ...
```

**Step 2: Add class docstrings to all models**

Example:
```python
class Employee(Base, TimestampMixin):
    """Employee model representing all employees in the HRMS system.

    Attributes:
        id: Clerk user ID (primary key)
        email: Unique email address
        employee_id: Company-assigned employee ID
        first_name: Employee's first name
        last_name: Employee's last name
        role: Employee role (admin, hr, or employee)
        department: Department name
        designation: Job title
        joining_date: Date employee joined the company
        attendances: Relationship to attendance records
        leave_requests: Relationship to leave requests
        payroll: Relationship to payroll record

    Properties:
        full_name: Combined first and last name
    """
    __tablename__ = "employees"
    # ... rest of model ...
```

**Step 3: Add method docstrings to all service methods**

Example for `employee_service.py`:
```python
@staticmethod
async def create(db: AsyncSession, data: EmployeeCreate) -> Employee:
    """Create a new employee record.

    Checks for duplicate email and employee_id before creating.
    Raises HTTPException if duplicate is found.

    Args:
        db: Async database session
        data: Employee creation data from request

    Returns:
        The created Employee object

    Raises:
        HTTPException 400: If email or employee_id already exists
        HTTPException 400: If integrity error occurs during creation
    """
    # ... existing code ...
```

**Step 4: Commit**

```bash
git add app/models/ app/schemas/ app/services/
git commit -m "docs: add comprehensive docstrings to all modules, classes, and methods"
```

---

## Task 12: Add Request ID Tracking (MEDIUM)

**Priority:** MEDIUM
**Estimated Time:** 1 hour
**Files to Modify:**
- `requirements.txt`
- `app/main.py`

**Step 1: Add uuid to requirements.txt (should already be there)**

**Step 2: Add request ID middleware**

Create `app/middleware/request_id.py`:
```python
import uuid
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
import logging

logger = logging.getLogger(__name__)


class RequestIDMiddleware(BaseHTTPMiddleware):
    """Middleware to add unique request ID to each request."""

    async def dispatch(self, request: Request, call_next):
        # Generate or use existing request ID
        request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())

        # Add to request state
        request.state.request_id = request_id

        # Process request
        response = await call_next(request)

        # Add request ID to response headers
        response.headers["X-Request-ID"] = request_id

        # Log request ID
        logger.info(f"Request {request_id}: {request.method} {request.url.path}")

        return response
```

**Step 3: Add middleware to app/main.py**

```python
from app.middleware.request_id import RequestIDMiddleware

# Add after app creation
app.add_middleware(RequestIDMiddleware)
```

**Step 4: Update logging to include request ID**

```python
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    request_id = getattr(request.state, "request_id", "unknown")
    logger.error(f"Request {request_id} - Unhandled exception: {exc}", exc_info=True)
    # ... rest of code ...
```

**Step 5: Commit**

```bash
git add app/middleware/ app/main.py
git commit -m "feat: add request ID tracking middleware"
```

---

## Task 13: Fix Timezone Handling (MEDIUM)

**Priority:** MEDIUM
**Estimated Time:** 1 hour
**Files to Modify:**
- `app/services/attendance_service.py`
- `app/core/config.py`

**Step 1: Add timezone configuration to config.py**

```python
from pydantic_settings import BaseSettings
from functools import lru_cache
from datetime import timezone
import pytz

class Settings(BaseSettings):
    # ... existing fields ...

    # Timezone settings
    TIMEZONE: str = "UTC"

    @property
    def tzinfo(self) -> timezone:
        """Get timezone object from TIMEZONE string"""
        return pytz.timezone(self.TIMEZONE)
```

**Step 2: Update attendance_service.py to use timezone-aware datetimes**

```python
from datetime import datetime, timezone
from app.core.config import get_settings

settings = get_settings()

@staticmethod
async def check_in(
    db: AsyncSession,
    employee_id: str,
    check_in_data: AttendanceCheckIn
) -> Attendance:
    # Use UTC now
    now = datetime.now(timezone.utc).astimezone(settings.tzinfo)
    today = now.date()

    check_in_time = check_in_data.check_in_time or now.time()

    attendance = Attendance(
        id=str(uuid.uuid4()),
        employee_id=employee_id,
        date=today,
        status=AttendanceStatus.PRESENT,
        check_in_time=check_in_time
    )

    # ... rest of code ...
```

**Step 3: Update .env.example**

```env
# Add timezone setting
TIMEZONE=UTC
```

**Step 4: Commit**

```bash
git add app/core/config.py app/services/attendance_service.py .env.example
git commit -m "feat: add timezone-aware datetime handling"
```

---

## Task 14: Fix Property Serialization (MEDIUM)

**Priority:** MEDIUM
**Estimated Time:** 30 minutes
**Files to Modify:**
- `app/schemas/employee.py`
- `app/schemas/payroll.py`

**Step 1: Replace @property with @computed_field in employee.py**

```python
from pydantic import computed_field

class EmployeeResponse(EmployeeBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    date_of_birth: date | None
    phone: str | None
    address: str | None
    profile_picture_url: str | None
    created_at: date

    @computed_field  # Changed from @property
    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}"
```

**Step 2: Fix payroll.py similarly**

```python
from pydantic import computed_field

class PayrollCreate(PayrollBase):
    employee_id: str

    @computed_field  # Changed from @property
    @property
    def net_salary(self) -> float:
        total_allowances = self.housing_allowance + self.transport_allowance + self.other_allowances
        total_deductions = self.tax_deduction + self.insurance_deduction + self.other_deductions
        return self.basic_salary + total_allowances - total_deductions
```

**Step 3: Commit**

```bash
git add app/schemas/employee.py app/schemas/payroll.py
git commit -m "fix: use computed_field for serializable properties"
```

---

## Task 15: Remove Unused Imports (LOW)

**Priority:** LOW
**Estimated Time:** 30 minutes
**Files to Modify:**
- 9 files with unused imports

**Step 1: Remove unused imports from each file**

**app/models/base.py:**
Remove: `datetime`

**app/models/employee.py:**
Remove: `Numeric`, `ForeignKey`

**app/models/attendance.py:**
Remove: `date`, `datetime`, `time`, `DateTime`

**app/models/leave.py:**
Remove: `date`

**app/models/payroll.py:**
Remove: `date`

**app/schemas/attendance.py:**
Remove: `field_validator`

**app/schemas/payroll.py:**
Remove: `Decimal`

**app/services/attendance_service.py:**
Remove: `time`

**app/services/employee_service.py:**
Remove: `EmployeeRole`

**app/services/leave_service.py:**
Remove: `and_`, `LeaveType`

**Step 2: Verify no import errors**

```bash
python -m py_compile app/models/*.py app/schemas/*.py app/services/*.py
```

**Step 3: Commit**

```bash
git add app/models/ app/schemas/ app/services/
git commit -m "refactor: remove unused imports from all modules"
```

---

## Task 16: Fix Line Length Violations (LOW)

**Priority:** LOW
**Estimated Time:** 15 minutes
**Files to Modify:**
- `app/models/employee.py`
- `app/models/payroll.py`
- `app/services/payroll_service.py`

**Step 1: Fix employee.py lines 36-38**

Split long lines or use parentheses for continuation:
```python
# If there are long lines, break them appropriately
```

**Step 2: Fix payroll.py line 12**

```python
# Break long line if present
```

**Step 3: Fix payroll_service.py line 84**

```python
# Break long line if present
```

**Step 4: Commit**

```bash
git add app/models/employee.py app/models/payroll.py app/services/payroll_service.py
git commit -m "style: fix PEP 8 line length violations"
```

---

## Task 17: Improve Health Check (LOW)

**Priority:** LOW
**Estimated Time:** 30 minutes
**File to Modify:** `app/main.py`

**Step 1: Enhance health check endpoint**

```python
@app.get("/health", tags=["health"])
@limiter.limit("120/minute")
async def health(request: Request):
    """Health check endpoint with system status"""
    from app.core.database import engine

    # Check database connection
    db_status = "disconnected"
    try:
        async with engine.begin() as conn:
            await conn.execute(select(Employee).limit(1))
        db_status = "connected"
    except Exception as e:
        logger.error(f"Database health check failed: {e}")

    return {
        "status": "healthy" if db_status == "connected" else "degraded",
        "version": settings.APP_VERSION,
        "database": db_status,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
```

**Step 2: Commit**

```bash
git add app/main.py
git commit -m "feat: enhance health check with database connectivity"
```

---

## Task 18: Add Error Response Schemas (MEDIUM)

**Priority:** MEDIUM
**Estimated Time:** 1 hour
**Files to Modify:**
- `app/schemas/errors.py` (new)
- All API route files

**Step 1: Create error response schemas**

Create `app/schemas/errors.py`:
```python
from pydantic import BaseModel, Field
from typing import Dict, Any, List


class ErrorDetail(BaseModel):
    """Detailed error information"""
    field: str | None = Field(None, description="Field with error, if applicable")
    message: str = Field(..., description="Error message")
    type: str = Field(..., description="Error type")


class ErrorResponse(BaseModel):
    """Standard error response"""
    detail: str = Field(..., description="Error message")
    error_code: str | None = Field(None, description="Application error code")
    errors: List[ErrorDetail] | None = Field(None, description="Detailed validation errors")
    request_id: str | None = Field(None, description="Request ID for tracking")


class ValidationErrorResponse(BaseModel):
    """Validation error response"""
    detail: str = Field(default="Validation error")
    errors: List[Dict[str, Any]] = Field(..., description="Validation error details")
```

**Step 2: Update routes to include error responses**

```python
from app.schemas.errors import ErrorResponse

@router.get("/employees/{employee_id}", response_model=EmployeeResponse, responses={404: {"model": ErrorResponse}, 403: {"model": ErrorResponse}})
async def get_employee(
    employee_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    # ... existing code ...
```

**Step 3: Commit**

```bash
git add app/schemas/errors.py app/api/v1/
git commit -m "feat: add standard error response schemas"
```

---

## Task 19: Change DEBUG Default to False (LOW)

**Priority:** LOW
**Estimated Time:** 5 minutes
**File to Modify:** `app/core/config.py`

**Step 1: Change the default**

```python
# OLD:
DEBUG: bool = True

# NEW:
DEBUG: bool = False
```

**Step 2: Commit**

```bash
git add app/core/config.py
git commit -m "security: change DEBUG default to False"
```

---

## Task 20: Add Comprehensive Tests (MEDIUM)

**Priority:** MEDIUM
**Estimated Time:** 3 hours
**Files to Modify:**
- `tests/test_api.py` (extend)

**Step 1: Add integration tests for Attendance**

```python
@pytest.mark.asyncio
async def test_check_in_checkout_flow(client, db_session):
    """Test complete check-in and check-out flow"""
    # Create employee
    employee = await EmployeeService.create(db_session, employee_data)

    # Mock authentication
    app.dependency_overrides[get_current_user] = lambda: {"user_id": employee.id, "role": "employee"}

    # Check in
    response = await client.post("/api/v1/attendance/check-in")
    assert response.status_code == 201
    data = response.json()
    assert data["check_in_time"] is not None

    # Check out
    response = await client.post("/api/v1/attendance/check-out")
    assert response.status_code == 200
    data = response.json()
    assert data["check_out_time"] is not None
    assert data["hours_worked"] is not None
```

**Step 2: Add integration tests for Leave**

```python
@pytest.mark.asyncio
async def test_leave_approval_flow(client, db_session):
    """Test leave request and approval flow"""
    # Create employee and HR user
    employee = await EmployeeService.create(db_session, employee_data)
    hr_user = {"user_id": "hr-123", "role": "hr"}

    # Create leave request
    app.dependency_overrides[get_current_user] = lambda: {"user_id": employee.id, "role": "employee"}
    response = await client.post("/api/v1/leave", json={
        "leave_type": "paid",
        "start_date": "2024-02-01",
        "end_date": "2024-02-03",
        "remarks": "Vacation"
    })
    assert response.status_code == 201
    leave_id = response.json()["id"]

    # Approve leave
    app.dependency_overrides[get_current_user] = lambda: hr_user
    response = await client.put(f"/api/v1/leave/{leave_id}", json={
        "status": "approved"
    })
    assert response.status_code == 200
    assert response.json()["status"] == "approved"
```

**Step 3: Add tests for Payroll**

```python
@pytest.mark.asyncio
async def test_payroll_calculation(client, db_session):
    """Test payroll net_salary calculation"""
    employee = await EmployeeService.create(db_session, employee_data)
    admin_user = {"user_id": "admin-123", "role": "admin"}

    app.dependency_overrides[get_current_user] = lambda: admin_user

    response = await client.post("/api/v1/payroll", json={
        "employee_id": employee.id,
        "basic_salary": 5000,
        "housing_allowance": 1000,
        "transport_allowance": 500,
        "tax_deduction": 500,
        "effective_date": "2024-01-01"
    })

    assert response.status_code == 201
    data = response.json()
    # 5000 + 1000 + 500 - 500 = 6000
    assert data["net_salary"] == 6000
```

**Step 4: Commit**

```bash
git add tests/test_api.py
git commit -m "test: add integration tests for Attendance, Leave, and Payroll"
```

---

## Summary of All Tasks

| Task | Priority | Time | Status |
|------|----------|------|--------|
| 1. Fix Clerk JWT Authentication | CRITICAL | 1h | Pending |
| 2. Implement Attendance API | CRITICAL | 1.5h | Pending |
| 3. Implement Leave API | CRITICAL | 1h | Pending |
| 4. Implement Payroll API | CRITICAL | 1h | Pending |
| 5. Add Global Exception Handler | CRITICAL | 0.5h | Pending |
| 6. Fix Count Queries | HIGH | 0.75h | Pending |
| 7. Add Rate Limiting | HIGH | 1h | Pending |
| 8. Add Logging | HIGH | 1.5h | Pending |
| 9. Fix Race Condition | HIGH | 0.75h | Pending |
| 10. Add Pagination Limits | HIGH | 0.5h | Pending |
| 11. Add Docstrings | MEDIUM | 2h | Pending |
| 12. Add Request ID Tracking | MEDIUM | 1h | Pending |
| 13. Fix Timezone Handling | MEDIUM | 1h | Pending |
| 14. Fix Property Serialization | MEDIUM | 0.5h | Pending |
| 15. Remove Unused Imports | LOW | 0.5h | Pending |
| 16. Fix Line Length | LOW | 0.25h | Pending |
| 17. Improve Health Check | LOW | 0.5h | Pending |
| 18. Add Error Schemas | MEDIUM | 1h | Pending |
| 19. Change DEBUG Default | LOW | 0.1h | Pending |
| 20. Add More Tests | MEDIUM | 3h | Pending |

**Total Estimated Time: 20-30 hours**

---

## Execution Order Recommendation

**Phase 1: Critical (Fix broken functionality)**
- Tasks 1, 2, 3, 4, 5 (5 hours)

**Phase 2: High Priority (Performance & Security)**
- Tasks 6, 7, 8, 9, 10 (4.5 hours)

**Phase 3: Medium Priority (Code Quality)**
- Tasks 11, 12, 13, 14, 18, 20 (8.5 hours)

**Phase 4: Low Priority (Polish)**
- Tasks 15, 16, 17, 19 (1.5 hours)

---

## Next Steps

1. **Start with Phase 1** - Execute Tasks 1-5 to fix critical issues
2. **Test after each phase** - Run test suite to verify no regressions
3. **Update documentation** - Keep README.md in sync with changes
4. **Commit frequently** - One commit per task for easy rollback

Would you like me to begin executing this plan?
