# HRMS Backend API

A modern, FastAPI-based Human Resource Management System backend with Clerk authentication, designed for scalability and performance.

## Features

- **Secure Authentication**: Clerk JWT-based authentication with role-based access control
- **Employee Management**: Complete CRUD operations for employee profiles
- **Attendance Tracking**: Check-in/check-out functionality with hours worked calculation
- **Leave Management**: Leave request creation, approval workflow, and status tracking
- **Payroll Management**: Salary structure, allowances, deductions, and net salary calculation
- **Role-Based Access Control**: Admin, HR, and Employee roles with appropriate permissions
- **Async/Await Architecture**: High-performance async operations throughout
- **Auto-Generated Documentation**: Interactive API docs with Swagger UI and ReDoc
- **Comprehensive Testing**: Full test suite with pytest and async support

## Tech Stack

- **Framework**: FastAPI 0.115.0
- **Database**: PostgreSQL (via Supabase)
- **ORM**: SQLAlchemy 2.0 (async)
- **Authentication**: Clerk JWT
- **Validation**: Pydantic v2
- **Migrations**: Alembic
- **Testing**: pytest, pytest-asyncio, httpx, aiosqlite
- **ASGI Server**: Uvicorn

## Quick Start

### Prerequisites

- Python 3.11 or higher
- Supabase account (for PostgreSQL database)
- Clerk account (for authentication)

### 1. Installation

Clone the repository and install dependencies:

```bash
git clone <repository-url>
cd hrms-backend
pip install -r requirements.txt
```

### 2. Environment Configuration

Create a `.env` file from the example:

```bash
cp .env.example .env
```

Edit `.env` with your credentials:

```env
# Supabase Database
SUPABASE_DB_URL=postgresql+asyncpg://user:password@host.supabase.co:5432/postgres

# Clerk Authentication
CLERK_PUBLISHABLE_KEY=pk_test_your_key_here
CLERK_SECRET_KEY=sk_test_your_key_here
CLERK_JWT_ISSUER=https://your-app.clerk.accounts.dev

# Application
APP_NAME=HRMS API
APP_VERSION=1.0.0
DEBUG=True
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:8000
```

### 3. Database Setup

Run Alembic migrations to create database tables:

```bash
alembic upgrade head
```

### 4. Start the Server

Development mode with auto-reload:

```bash
uvicorn app.main:app --reload --port 8000
```

Production mode:

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

### 5. Access API Documentation

Once the server is running, access the interactive documentation:

- **Swagger UI**: http://localhost:8000/docs
- **ReDoc**: http://localhost:8000/redoc

## API Endpoints

### Authentication

All endpoints require a valid Clerk JWT token in the `Authorization` header:

```
Authorization: Bearer <your-clerk-jwt-token>
```

### Base Endpoints

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| GET | `/` | API information and version | Public |
| GET | `/health` | Health check endpoint | Public |

### Employee Management

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| POST | `/api/v1/employees` | Create new employee | Admin, HR |
| GET | `/api/v1/employees` | List all employees (paginated) | Admin, HR |
| GET | `/api/v1/employees/me` | Get current user's profile | All Users |
| PUT | `/api/v1/employees/me` | Update own profile (limited fields) | All Users |
| GET | `/api/v1/employees/{employee_id}` | Get employee by ID | Owner, Admin, HR |
| PUT | `/api/v1/employees/{employee_id}` | Update employee (all fields) | Admin, HR |
| DELETE | `/api/v1/employees/{employee_id}` | Delete employee | Admin |

#### Example: Create Employee

```bash
curl -X POST "http://localhost:8000/api/v1/employees" \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "id": "emp_12345",
    "email": "john.doe@example.com",
    "employee_id": "EMP001",
    "first_name": "John",
    "last_name": "Doe",
    "joining_date": "2024-01-01",
    "role": "employee",
    "department": "Engineering",
    "designation": "Software Engineer"
  }'
```

#### Example: Update Own Profile

```bash
curl -X PUT "http://localhost:8000/api/v1/employees/me" \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "phone": "+1234567890",
    "address": "123 Main St, City, Country"
  }'
```

### Attendance Management

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| POST | `/api/v1/attendance/check-in` | Check in for the day | All Users |
| POST | `/api/v1/attendance/check-out` | Check out for the day | All Users |
| GET | `/api/v1/attendance/my` | Get own attendance records | All Users |
| GET | `/api/v1/attendance` | Get all attendance (with filters) | Admin, HR |
| POST | `/api/v1/attendance/{employee_id}` | Create attendance manually | Admin, HR |
| PUT | `/api/v1/attendance/{attendance_id}` | Update attendance record | Admin, HR |
| DELETE | `/api/v1/attendance/{attendance_id}` | Delete attendance record | Admin |

#### Example: Check In

```bash
curl -X POST "http://localhost:8000/api/v1/attendance/check-in" \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "check_in_time": "09:00:00"
  }'
```

#### Example: Get My Attendance

```bash
curl -X GET "http://localhost:8000/api/v1/attendance/my?start_date=2024-01-01&end_date=2024-01-31" \
  -H "Authorization: Bearer <token>"
```

### Leave Management

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| POST | `/api/v1/leave` | Create leave request | All Users |
| GET | `/api/v1/leave/my` | Get own leave requests | All Users |
| GET | `/api/v1/leave` | Get all leave requests | Admin, HR |
| PUT | `/api/v1/leave/{leave_id}` | Approve/reject request | Admin, HR |
| DELETE | `/api/v1/leave/{leave_id}` | Delete own pending request | Owner |

#### Example: Create Leave Request

```bash
curl -X POST "http://localhost:8000/api/v1/leave" \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "leave_type": "paid",
    "start_date": "2024-02-01",
    "end_date": "2024-02-03",
    "remarks": "Family vacation"
  }'
```

#### Example: Approve Leave Request (HR/Admin)

```bash
curl -X PUT "http://localhost:8000/api/v1/leave/leave_123" \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "status": "approved"
  }'
```

#### Leave Types
- `paid`: Paid leave
- `sick`: Sick leave
- `unpaid`: Unpaid leave

#### Leave Statuses
- `pending`: Awaiting approval
- `approved`: Approved by HR/Admin
- `rejected`: Rejected by HR/Admin

### Payroll Management

| Method | Endpoint | Description | Access |
|--------|----------|-------------|--------|
| POST | `/api/v1/payroll` | Create payroll record | Admin, HR |
| GET | `/api/v1/payroll/my` | Get own payroll (read-only) | All Users |
| GET | `/api/v1/payroll` | Get all payroll records | Admin, HR |
| GET | `/api/v1/payroll/{employee_id}` | Get employee payroll | Admin, HR |
| PUT | `/api/v1/payroll/{employee_id}` | Update payroll record | Admin, HR |
| DELETE | `/api/v1/payroll/{employee_id}` | Delete payroll record | Admin |

#### Example: Create Payroll

```bash
curl -X POST "http://localhost:8000/api/v1/payroll" \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "employee_id": "emp_12345",
    "basic_salary": 50000.00,
    "housing_allowance": 5000.00,
    "transport_allowance": 2000.00,
    "other_allowances": 1000.00,
    "tax_deduction": 5000.00,
    "insurance_deduction": 2000.00,
    "other_deductions": 0.00,
    "effective_date": "2024-01-01"
  }'
```

**Net Salary Calculation:**
```
net_salary = basic_salary + housing_allowance + transport_allowance + other_allowances
             - tax_deduction - insurance_deduction - other_deductions
```

## Role-Based Access Control

The API implements three roles with different permission levels:

### Admin
- Full access to all endpoints
- Can create, update, delete employees
- Can manage all attendance records
- Can approve/reject leave requests
- Full payroll management access
- Can delete any data

### HR (Human Resources)
- Can view and create employees
- Can update employee information
- Can view and manage all attendance records
- Can approve/reject leave requests
- Can manage payroll information
- Cannot delete employees or payroll records

### Employee
- Can view and update own profile (limited fields)
- Can check in/check out
- Can view own attendance records
- Can create and delete own pending leave requests
- Can view own payroll information (read-only)

## Running Tests

The project includes a comprehensive test suite using pytest with async support.

### Run All Tests

```bash
pytest tests/ -v
```

### Run Specific Test Class

```bash
pytest tests/test_api.py::TestEmployeeEndpoints -v
```

### Run with Coverage

```bash
pytest tests/ --cov=app --cov-report=html
```

### Test Features

- **Isolated Database**: Each test uses an in-memory SQLite database
- **Async Support**: All tests use pytest-asyncio for async operations
- **Fixtures**: Reusable fixtures for database sessions, HTTP clients, and mock users
- **Authentication Mocking**: Tests mock Clerk authentication for isolated testing
- **Comprehensive Coverage**: Tests cover happy paths, error cases, and edge cases

## Project Structure

```
hrms-backend/
├── app/
│   ├── __init__.py
│   ├── main.py                 # FastAPI application entry point
│   ├── api/
│   │   ├── __init__.py
│   │   └── v1/
│   │       ├── __init__.py
│   │       ├── router.py       # API v1 router configuration
│   │       ├── employees.py    # Employee endpoints
│   │       ├── attendance.py   # Attendance endpoints
│   │       ├── leave.py        # Leave management endpoints
│   │       └── payroll.py      # Payroll endpoints
│   ├── core/
│   │   ├── __init__.py
│   │   ├── config.py           # Application configuration
│   │   ├── database.py         # Database connection and session
│   │   └── security.py         # Authentication and authorization
│   ├── models/
│   │   ├── __init__.py
│   │   ├── base.py            # Base model with timestamps
│   │   ├── employee.py        # Employee ORM model
│   │   ├── attendance.py      # Attendance ORM model
│   │   ├── leave.py           # Leave request ORM model
│   │   └── payroll.py         # Payroll ORM model
│   ├── schemas/
│   │   ├── __init__.py
│   │   ├── employee.py        # Employee Pydantic schemas
│   │   ├── attendance.py      # Attendance Pydantic schemas
│   │   ├── leave.py           # Leave Pydantic schemas
│   │   └── payroll.py         # Payroll Pydantic schemas
│   └── services/
│       ├── __init__.py
│       ├── employee_service.py    # Employee business logic
│       ├── attendance_service.py  # Attendance business logic
│       ├── leave_service.py       # Leave business logic
│       └── payroll_service.py     # Payroll business logic
├── tests/
│   ├── __init__.py
│   ├── conftest.py            # Pytest configuration and fixtures
│   └── test_api.py            # API endpoint tests
├── alembic/
│   ├── versions/              # Database migration versions
│   └── env.py                 # Alembic environment configuration
├── docs/
│   └── plans/                 # Implementation plans
├── alembic.ini                # Alembic configuration
├── requirements.txt           # Python dependencies
├── .env.example              # Environment variables template
├── .gitignore                # Git ignore rules
└── README.md                 # This file
```

## Database Schema

### Employees Table
- `id`: Primary key (Clerk user ID)
- `email`: Unique email address
- `employee_id`: Unique company employee code
- `first_name`, `last_name`: Employee name
- `date_of_birth`: Date of birth
- `phone`, `address`: Contact information
- `role`: Employee role (admin/hr/employee)
- `department`, `designation`: Job information
- `joining_date`: Date of joining
- `created_at`, `updated_at`: Timestamps

### Attendances Table
- `id`: Primary key (UUID)
- `employee_id`: Foreign key to employees
- `date`: Attendance date
- `status`: present/absent/half_day/leave
- `check_in_time`, `check_out_time`: Time stamps
- `hours_worked`: Calculated hours (HH:MM format)
- `remarks`: Optional notes
- `created_at`, `updated_at`: Timestamps

### Leave Requests Table
- `id`: Primary key (UUID)
- `employee_id`: Foreign key to employees
- `leave_type`: paid/sick/unpaid
- `start_date`, `end_date`: Leave period
- `status`: pending/approved/rejected
- `remarks`: Request notes
- `rejection_reason`: Reason if rejected
- `approved_by`: Approver employee ID
- `approved_at`: Approval date
- `created_at`, `updated_at`: Timestamps

### Payrolls Table
- `id`: Primary key (UUID)
- `employee_id`: Foreign key to employees (unique)
- `basic_salary`: Base salary
- `housing_allowance`, `transport_allowance`, `other_allowances`: Allowances
- `tax_deduction`, `insurance_deduction`, `other_deductions`: Deductions
- `net_salary`: Calculated net salary
- `effective_date`: Salary effective date
- `created_at`, `updated_at`: Timestamps

## Development

### Code Style

The project follows Python best practices:
- Type hints for function signatures
- Docstrings for all public functions and classes
- Async/await for all database operations
- Service layer pattern for business logic
- Dependency injection for testability

### Adding New Endpoints

1. Define Pydantic schemas in `app/schemas/`
2. Create service methods in `app/services/`
3. Add routes in `app/api/v1/`
4. Register routes in `app/api/v1/router.py`
5. Add tests in `tests/test_api.py`
6. Update API documentation in README.md

### Database Migrations

Create a new migration after model changes:

```bash
alembic revision --autogenerate -m "Description of changes"
```

Apply migrations:

```bash
alembic upgrade head
```

Rollback migrations:

```bash
alembic downgrade -1
```

## Production Deployment

### Environment Variables

Ensure the following are set in production:
- `DEBUG=False`
- Strong database credentials
- Proper CORS origins
- Secure Clerk keys

### Docker Support

Build and run with Docker:

```bash
docker build -t hrms-api .
docker run -p 8000:8000 --env-file .env hrms-api
```

### Performance Considerations

- Use connection pooling for database
- Enable CORS for specific origins only
- Configure appropriate number of workers
- Use CDN for static assets if needed
- Monitor database query performance

## Troubleshooting

### Common Issues

**Database Connection Error**
- Verify `SUPABASE_DB_URL` is correct
- Check Supabase database is active
- Ensure network connectivity

**Authentication Fails**
- Verify Clerk keys are correct
- Check JWT token is not expired
- Ensure `CLERK_JWT_ISSUER` matches your Clerk app

**Migration Errors**
- Drop and recreate database if needed
- Check Alembic configuration
- Verify model definitions

## License

This project is part of the HRMS Hackathon implementation.

## Support

For issues and questions, please refer to the project documentation or contact the development team.

---

**Built with FastAPI, SQLAlchemy, and Clerk Authentication**
