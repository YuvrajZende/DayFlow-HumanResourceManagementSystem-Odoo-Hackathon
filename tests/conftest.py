"""Pytest configuration and fixtures for HRMS Backend API tests"""

import pytest
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.core.database import Base, get_db
from app.core.config import get_settings
from app.core.security import get_current_user, verify_auth_token

settings = get_settings()

# Test database URL using SQLite in-memory for fast, isolated tests
TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"

# Create async engine for test database
engine = create_async_engine(
    TEST_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)

# Create test session factory
TestSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False
)


@pytest.fixture(scope="function")
async def db_session():
    """
    Fixture that provides a database session for testing.

    Creates all tables before the test, drops them after,
    and yields a session for use in tests.
    """
    # Create all tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    # Provide session to test
    async with TestSessionLocal() as session:
        yield session

    # Cleanup: drop all tables after test
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest.fixture(scope="function")
async def client(db_session: AsyncSession, mock_user):
    """
    Fixture that provides an async HTTP client for testing API endpoints.

    Overrides the get_db and authentication dependencies.
    """
    async def override_get_db():
        yield db_session

    async def override_get_current_user():
        return mock_user

    async def override_verify_auth_token():
        return {"sub": mock_user["user_id"], "email": mock_user["email"], "role": mock_user["role"]}

    # Override dependencies
    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_get_current_user
    app.dependency_overrides[verify_auth_token] = override_verify_auth_token

    # Create async test client
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test"
    ) as ac:
        yield ac

    # Clean up dependency overrides
    app.dependency_overrides.clear()


@pytest.fixture
def mock_user():
    """
    Fixture that provides a mock user for authentication testing.

    Returns a dictionary with user details simulating an Auth.js JWT payload.
    """
    return {
        "user_id": "test-user-123",
        "email": "test@example.com",
        "role": "admin"
    }


@pytest.fixture(scope="function")
async def unauthenticated_client(db_session: AsyncSession):
    """
    Fixture that provides an async HTTP client WITHOUT auth override.
    Used for testing authentication requirements.
    """
    async def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test"
    ) as ac:
        yield ac

    app.dependency_overrides.clear()


@pytest.fixture
def mock_employee_user():
    """
    Fixture that provides a mock employee user (non-admin) for testing role-based access.
    """
    return {
        "user_id": "emp-user-456",
        "email": "employee@example.com",
        "role": "employee"
    }


@pytest.fixture
def mock_hr_user():
    """
    Fixture that provides a mock HR user for testing HR-specific permissions.
    """
    return {
        "user_id": "hr-user-789",
        "email": "hr@example.com",
        "role": "hr"
    }


@pytest.fixture(scope="function")
async def employee_client(db_session: AsyncSession, mock_employee_user):
    """
    Fixture that provides an async HTTP client with employee role.
    """
    async def override_get_db():
        yield db_session

    async def override_get_current_user():
        return mock_employee_user

    async def override_verify_auth_token():
        return {"sub": mock_employee_user["user_id"], "email": mock_employee_user["email"], "role": mock_employee_user["role"]}

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_get_current_user
    app.dependency_overrides[verify_auth_token] = override_verify_auth_token

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test"
    ) as ac:
        yield ac

    app.dependency_overrides.clear()
