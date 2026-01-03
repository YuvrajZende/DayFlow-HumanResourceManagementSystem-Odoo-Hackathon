"""
Database configuration for Supabase PostgreSQL.

This module sets up the async SQLAlchemy connection to Supabase's PostgreSQL database.
The connection string should be the Supabase connection pooler URL with ?sslmode=require.
"""

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import declarative_base
from sqlalchemy.pool import NullPool
from app.core.config import get_settings
import logging

settings = get_settings()
logger = logging.getLogger(__name__)

# Convert database URL to async format if needed
# Supabase provides postgres:// or postgresql:// but we need postgresql+asyncpg://
db_url = settings.SUPABASE_DB_URL
if db_url.startswith("postgres://"):
    db_url = db_url.replace("postgres://", "postgresql+asyncpg://", 1)
elif db_url.startswith("postgresql://") and "+asyncpg" not in db_url:
    db_url = db_url.replace("postgresql://", "postgresql+asyncpg://", 1)

logger.info(f"Database URL dialect: {db_url.split('://')[0]}")

# Create async engine for Supabase PostgreSQL
# Using NullPool for serverless-friendly connection handling
engine = create_async_engine(
    db_url,
    echo=False,
    future=True,
    # NullPool is recommended for serverless environments
    # It creates a new connection for each request
    poolclass=NullPool,
)

# Create session factory
AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)

# Declarative base for models
Base = declarative_base()


async def get_db() -> AsyncSession:
    """
    Dependency for database session injection.
    
    Provides an async database session that automatically handles
    commit on success and rollback on failure.
    
    Usage:
        @app.get("/items")
        async def get_items(db: AsyncSession = Depends(get_db)):
            ...
    """
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception as e:
            logger.error(f"Database error: {e}")
            await session.rollback()
            raise
        finally:
            await session.close()


async def init_db():
    """
    Initialize database by creating all tables.
    
    This should be called on application startup if auto-migration is desired.
    For production, use Alembic migrations instead.
    """
    logger.info("Initializing database...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    logger.info("Database initialized successfully")


async def check_db_connection() -> bool:
    """
    Check if database connection is working.
    
    Returns:
        True if connection successful, False otherwise
    """
    try:
        async with AsyncSessionLocal() as session:
            await session.execute("SELECT 1")
            return True
    except Exception as e:
        logger.error(f"Database connection check failed: {e}")
        return False
