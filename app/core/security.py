"""
Auth.js (NextAuth v5) JWT Verification for FastAPI Backend.

This module verifies JWT tokens issued by Auth.js from the Next.js frontend.
Auth.js uses a symmetric key (AUTH_SECRET) to sign JWTs, so we verify using
the same secret.
"""

from jose import jwt, JWTError
from fastapi import HTTPException, status, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from typing import Optional
import logging

from app.core.config import get_settings

settings = get_settings()
security = HTTPBearer()
logger = logging.getLogger(__name__)


async def verify_auth_token(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    """
    Verify Auth.js JWT token and return user claims.

    Auth.js (NextAuth v5) uses the AUTH_SECRET environment variable to sign tokens.
    The token is signed using HS256 (symmetric) algorithm.

    Args:
        credentials: HTTP Bearer token from Authorization header

    Returns:
        Decoded JWT payload with user info

    Raises:
        HTTPException 401: If token is invalid or expired
    """
    token = credentials.credentials
    
    try:
        # Auth.js uses HS256 with AUTH_SECRET
        payload = jwt.decode(
            token,
            settings.AUTH_SECRET,
            algorithms=["HS256"],
            options={
                "verify_aud": False,
                "verify_iss": False,
                "verify_exp": True,
            }
        )
        
        logger.debug(f"Token verified for user: {payload.get('sub') or payload.get('email')}")
        return payload

    except JWTError as e:
        logger.warning(f"JWT verification failed: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token"
        )
    except Exception as e:
        logger.error(f"Token verification error: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token verification failed"
        )


async def get_current_user(payload: dict = Depends(verify_auth_token)) -> dict:
    """
    Extract current user information from verified JWT payload.
    
    Auth.js tokens typically contain:
    - sub: User ID
    - email: User's email
    - name: User's name
    - role: Custom role (if added in callbacks)
    
    Args:
        payload: The verified JWT claims
        
    Returns:
        Dict with user_id, email, name, and role
    """
    # Get user ID - Auth.js uses 'sub' for user ID
    user_id = payload.get("sub") or payload.get("id")
    
    # Get email from token
    email = payload.get("email")
    
    # Get role - this needs to be added to the token via Auth.js callbacks
    role = payload.get("role", "employee")  # Default to employee
    
    # Get name
    name = payload.get("name", "")
    
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token: missing user ID"
        )
    
    # Ensure user_id is an integer for database queries
    try:
        user_id_int = int(user_id)
    except (ValueError, TypeError):
        # Fallback if it's not a valid integer (should happen only in legacy/mixed mode)
        logger.warning(f"User ID {user_id} is not an integer")
        user_id_int = user_id

    return {
        "user_id": user_id_int,
        "email": email,
        "name": name,
        "role": role,
        "employee_id": payload.get("employee_id"),  # Custom field from DB
    }


def require_role(*roles: str):
    """
    Dependency factory to require specific user roles.
    
    Usage:
        @app.get("/admin", dependencies=[Depends(require_role("admin", "hr"))])
        async def admin_endpoint():
            ...
            
    Args:
        *roles: Allowed roles for the endpoint (e.g., "admin", "hr", "employee")
        
    Returns:
        A dependency function that checks user role
    """
    async def role_checker(current_user: dict = Depends(get_current_user)) -> dict:
        user_role = current_user.get("role", "employee")
        
        if user_role not in roles:
            logger.warning(f"Access denied for user {current_user.get('email')}: "
                          f"role '{user_role}' not in {roles}")
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Required role: {', '.join(roles)}"
            )
        return current_user
    return role_checker


# Alias for backward compatibility
verify_clerk_token = verify_auth_token
