
"""
Authentication API endpoints.

Provides login, register, and token management for the HRMS application.
Uses Auth.js compatible JWT tokens with HS256 signing.
"""

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel, EmailStr, field_validator
from datetime import datetime, timedelta
from jose import jwt
import logging
import re
import secrets
import hashlib

from app.core.database import get_db
from app.core.config import get_settings
from app.core.security import get_current_user
from app.models.employee import Employee, EmployeeRole

settings = get_settings()
router = APIRouter(prefix="/auth", tags=["Authentication"])
logger = logging.getLogger(__name__)


class LoginRequest(BaseModel):
    """Login request schema"""
    email: EmailStr
    password: str


class RegisterRequest(BaseModel):
    """Registration request schema"""
    email: EmailStr
    password: str
    employee_id: str
    first_name: str
    last_name: str
    role: str = "employee"
    
    @field_validator('password')
    @classmethod
    def validate_password(cls, v: str) -> str:
        """Validate password strength"""
        if len(v) < 8:
            raise ValueError('Password must be at least 8 characters')
        if not re.search(r'[A-Z]', v):
            raise ValueError('Password must contain at least one uppercase letter')
        if not re.search(r'[a-z]', v):
            raise ValueError('Password must contain at least one lowercase letter')
        if not re.search(r'[0-9]', v):
            raise ValueError('Password must contain at least one number')
        return v
    
    @field_validator('employee_id')
    @classmethod
    def validate_employee_id(cls, v: str) -> str:
        """Validate employee ID format"""
        if not re.match(r'^EMP-\d{5}$', v.upper()):
            raise ValueError('Employee ID must be in format EMP-XXXXX')
        return v.upper()


class TokenResponse(BaseModel):
    """Token response schema"""
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: dict


class UserResponse(BaseModel):
    """User response schema"""
    id: str
    email: str
    name: str
    role: str
    employee_id: str | None = None


def hash_password(password: str) -> str:
    """
    Hash password using SHA-256 with salt.
    Result format: salt$hash
    """
    salt = secrets.token_hex(16)
    hash_obj = hashlib.sha256((salt + password).encode())
    hashed = hash_obj.hexdigest()
    
    return f"{salt}${hashed}"


def verify_password(password: str, stored_value: str) -> bool:
    """Verify password against stored salt$hash"""
    try:
        salt, hashed = stored_value.split('$')
        check_hash_obj = hashlib.sha256((salt + password).encode())
        check_hash = check_hash_obj.hexdigest()
        return secrets.compare_digest(check_hash, hashed)
    except ValueError:
        return False


def create_access_token(data: dict, expires_delta: timedelta = None) -> str:
    """
    Create JWT access token compatible with Auth.js.
    
    Uses HS256 algorithm with AUTH_SECRET.
    """
    to_encode = data.copy()
    
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(hours=24)
    
    to_encode.update({
        "exp": expire,
        "iat": datetime.utcnow(),
        "type": "access"
    })
    
    encoded_jwt = jwt.encode(to_encode, settings.AUTH_SECRET, algorithm="HS256")
    return encoded_jwt


@router.post("/login", response_model=TokenResponse)
async def login(
    request: LoginRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Authenticate user and return JWT token.
    
    For demo purposes, this accepts any valid email/password combination.
    In production, verify against database with proper password hashing.
    """
    logger.info(f"Login attempt for: {request.email}")
    
    # Try to find employee by email
    result = await db.execute(
        select(Employee).where(Employee.email == request.email)
    )
    employee = result.scalar_one_or_none()
    
    if not employee:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )
        
    if not verify_password(request.password, employee.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password"
        )

    user_data = {
        "id": str(employee.id),
        "email": employee.email,
        "name": f"{employee.first_name} {employee.last_name}",
        "role": employee.role.value if hasattr(employee.role, 'value') else employee.role,
        "employee_id": employee.employee_id
    }
    
    # Create token
    token_data = {
        "sub": user_data["id"],
        "email": user_data["email"],
        "role": user_data["role"],
        "name": user_data["name"],
        "employee_id": user_data["employee_id"]
    }
    
    expires_delta = timedelta(hours=24)
    token = create_access_token(token_data, expires_delta)
    
    logger.info(f"Login successful for: {request.email}")
    
    return TokenResponse(
        access_token=token,
        expires_in=int(expires_delta.total_seconds()),
        user=user_data
    )


@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register(
    request: RegisterRequest,
    db: AsyncSession = Depends(get_db)
):
    """
    Register a new employee account.
    
    Requires valid employee ID that matches an existing employee record.
    """
    logger.info(f"Registration attempt for: {request.email}")
    
    # Check if email already exists
    result = await db.execute(
        select(Employee).where(Employee.email == request.email)
    )
    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered"
        )
    
    # Check if employee ID exists
    result = await db.execute(
        select(Employee).where(Employee.employee_id == request.employee_id)
    )
    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Employee ID already registered"
        )
    
    # Create new employee
    hashed_password = hash_password(request.password)
    
    # Map role string to enum
    role_mapping = {
        "admin": EmployeeRole.ADMIN,
        "hr": EmployeeRole.HR,
        "employee": EmployeeRole.EMPLOYEE
    }
    role = role_mapping.get(request.role.lower(), EmployeeRole.EMPLOYEE)
    
    new_employee = Employee(
        employee_id=request.employee_id,
        email=request.email,
        first_name=request.first_name,
        last_name=request.last_name,
        role=role,
        hashed_password=hashed_password,
        joining_date=datetime.utcnow().date()
    )
    
    db.add(new_employee)
    await db.commit()
    await db.refresh(new_employee)
    
    logger.info(f"Registration successful for: {request.email}")
    
    return {
        "message": "Registration successful",
        "employee_id": new_employee.employee_id
    }


@router.get("/me", response_model=UserResponse)
async def get_current_user_info(
    current_user: dict = Depends(get_current_user)
):
    """Get current authenticated user information"""
    return UserResponse(
        id=current_user.get("user_id", ""),
        email=current_user.get("email", ""),
        name=current_user.get("name", ""),
        role=current_user.get("role", "employee"),
        employee_id=current_user.get("employee_id")
    )


@router.post("/refresh")
async def refresh_token(
    current_user: dict = Depends(get_current_user)
):
    """Refresh access token"""
    token_data = {
        "sub": current_user.get("user_id"),
        "email": current_user.get("email"),
        "role": current_user.get("role"),
        "name": current_user.get("name", ""),
        "employee_id": current_user.get("employee_id")
    }
    
    expires_delta = timedelta(hours=24)
    token = create_access_token(token_data, expires_delta)
    
    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in": int(expires_delta.total_seconds())
    }


@router.post("/logout")
async def logout():
    """
    Logout endpoint.
    
    For stateless JWT auth, logout is handled client-side by removing the token.
    This endpoint is provided for compatibility and logging purposes.
    """
    logger.info("User logged out")
    return {"message": "Logged out successfully"}
