"""
HRMS API Main Application.

This is the entry point for the FastAPI application, configuring
middleware, routes, exception handlers, and lifecycle events.

Authentication: Auth.js (NextAuth v5)
Database: Supabase PostgreSQL
"""

from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
import logging

from app.core.config import get_settings
from app.core.database import init_db, AsyncSessionLocal
from app.api.v1.router import api_router

settings = get_settings()

# Configure logging
logging.basicConfig(
    level=logging.INFO if not settings.DEBUG else logging.DEBUG,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifespan handler for startup and shutdown events.
    """
    # Startup
    logger.info(f"{settings.APP_NAME} v{settings.APP_VERSION} starting up...")
    logger.info(f"Debug mode: {settings.DEBUG}")
    
    # Initialize database tables (optional - use migrations in production)
    if settings.DEBUG:
        try:
            await init_db()
            logger.info("Database tables initialized")
        except Exception as e:
            logger.warning(f"Database initialization skipped: {e}")
    
    yield  # Application is running
    
    # Shutdown
    logger.info(f"{settings.APP_NAME} shutting down...")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    debug=settings.DEBUG,
    description="""
## HRMS - Human Resource Management System API

### Authentication
This API uses **Auth.js (NextAuth v5)** for authentication. 
Include the JWT token in the Authorization header:
```
Authorization: Bearer <your-jwt-token>
```

### User Roles
- **admin**: Full access to all endpoints
- **hr**: HR management access
- **employee**: Self-service endpoints only
    """,
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH"],
    allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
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

    errors = []
    for error in exc.errors():
        sanitized_error = {
            "type": error.get("type"),
            "loc": error.get("loc"),
            "msg": error.get("msg"),
            "input": str(error.get("input")) if error.get("input") is not None else None
        }
        errors.append(sanitized_error)

    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "detail": "Validation error",
            "errors": errors
        }
    )


@app.get("/", tags=["root"])
async def root():
    """Root endpoint with API info"""
    return {
        "message": "HRMS API",
        "version": settings.APP_VERSION,
        "docs": "/docs",
        "redoc": "/redoc",
        "auth": "Auth.js (NextAuth v5)"
    }


@app.get("/health", tags=["health"])
async def health():
    """
    Basic health check endpoint.
    """
    return {
        "status": "healthy",
        "version": settings.APP_VERSION
    }


@app.get("/health/db", tags=["health"])
async def health_db():
    """
    Database health check endpoint.
    
    Verifies the connection to Supabase PostgreSQL database.
    """
    try:
        async with AsyncSessionLocal() as session:
            result = await session.execute(text("SELECT 1"))
            result.scalar()
            
        return {
            "status": "healthy",
            "database": "connected",
            "provider": "supabase",
            "version": settings.APP_VERSION
        }
    except Exception as e:
        logger.error(f"Database health check failed: {e}")
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "status": "unhealthy",
                "database": "disconnected",
                "error": str(e) if settings.DEBUG else "Database connection failed"
            }
        )


@app.get("/health/full", tags=["health"])
async def health_full():
    """
    Full system health check.
    
    Checks API status and database connection.
    """
    health_status = {
        "status": "healthy",
        "version": settings.APP_VERSION,
        "components": {
            "api": {"status": "healthy"},
            "database": {"status": "unknown"},
            "auth": {"status": "configured", "provider": "auth.js"}
        }
    }
    
    # Check database
    try:
        async with AsyncSessionLocal() as session:
            await session.execute(text("SELECT 1"))
        health_status["components"]["database"] = {
            "status": "healthy",
            "provider": "supabase"
        }
    except Exception as e:
        health_status["components"]["database"] = {
            "status": "unhealthy",
            "error": str(e) if settings.DEBUG else "Connection failed"
        }
        health_status["status"] = "degraded"
    
    # Auth.js uses symmetric JWT verification (no external JWKS endpoint to check)
    # Just verify AUTH_SECRET is configured
    if settings.AUTH_SECRET and len(settings.AUTH_SECRET) >= 32:
        health_status["components"]["auth"] = {
            "status": "healthy",
            "provider": "auth.js"
        }
    else:
        health_status["components"]["auth"] = {
            "status": "warning",
            "message": "AUTH_SECRET may be too short (recommended: 32+ characters)"
        }
    
    status_code = 200 if health_status["status"] == "healthy" else 503
    return JSONResponse(status_code=status_code, content=health_status)


# Include API v1 routes
app.include_router(api_router, prefix="/api")
