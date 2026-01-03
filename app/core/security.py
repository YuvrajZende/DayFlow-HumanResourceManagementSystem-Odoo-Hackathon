from jose import jwt, JWTError
from fastapi import HTTPException, status, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from app.core.config import get_settings

settings = get_settings()
security = HTTPBearer()


async def verify_clerk_token(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    """
    Verify Clerk JWT token and return user claims.

    Args:
        credentials: HTTP Bearer token from Authorization header

    Returns:
        Decoded JWT payload with user info

    Raises:
        HTTPException 401: If token is invalid or expired
    """
    token = credentials.credentials

    try:
        # Decode JWT without verification first to get issuer
        # Clerk tokens use RS256, we verify via Clerk's JWKS endpoint
        # For hackathon: using secret key verification
        payload = jwt.decode(
            token,
            settings.CLERK_SECRET_KEY,
            algorithms=["RS256"],
            options={"verify_aud": False}
        )

        # Verify issuer
        if payload.get("iss") != settings.CLERK_JWT_ISSUER:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token issuer"
            )

        return payload

    except JWTError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid token: {str(e)}"
        )


async def get_current_user(payload: dict = Depends(verify_clerk_token)) -> dict:
    """Extract current user from verified JWT payload"""
    return {
        "user_id": payload.get("sub"),
        "email": payload.get("email"),
        "role": payload.get("public_metadata", {}).get("role", "employee")
    }


def require_role(*roles: str):
    """Dependency factory to require specific user roles"""
    async def role_checker(current_user: dict = Depends(get_current_user)) -> dict:
        if current_user["role"] not in roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Required role: {roles}"
            )
        return current_user
    return role_checker
