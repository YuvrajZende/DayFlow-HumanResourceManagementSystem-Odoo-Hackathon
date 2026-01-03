# DayFlow - HR Management System

DayFlow is a modern Human Resource Management System (HRMS) designed for efficient workforce administration. Built with FastAPI backend and React frontend, it provides comprehensive tools for managing employees, attendance, leave requests, and payroll.

## Features

### Employee Management
- Complete employee directory with profiles
- Role-based access control (Admin, HR, Employee)
- Self-service profile updates

### Attendance Tracking
- Check-in and check-out functionality
- Real-time attendance monitoring
- Historical attendance logs with filtering

### Leave Management
- Leave request submission
- Multi-level approval workflow
- Leave types: Paid, Sick, Unpaid
- Calendar view for leave visualization

### Payroll Administration
- Salary structure management
- Automated net salary calculations
- Payment history tracking

## Technology Stack

### Backend
- Python 3.11+
- FastAPI
- SQLAlchemy (Async)
- SQLite (Development) / PostgreSQL (Production)
- JWT Authentication

### Frontend
- React 18
- TypeScript
- Vite
- Lucide Icons

## Project Structure

```
dayflow/
├── app/
│   ├── api/v1/          # API routes
│   ├── core/            # Configuration, security
│   ├── models/          # SQLAlchemy models
│   ├── schemas/         # Pydantic schemas
│   └── services/        # Business logic
├── frontend/
│   ├── components/      # React components
│   ├── services/        # API client
│   └── types.ts         # TypeScript types
└── seed_db.py           # Database seeding
```

## Quick Start

### Prerequisites
- Python 3.11 or higher
- Node.js 18 or higher
- npm or bun

### Backend Setup

1. Create and activate virtual environment:
```bash
python -m venv venv
source venv/bin/activate  # Linux/Mac
venv\Scripts\activate     # Windows
```

2. Install dependencies:
```bash
pip install -r requirements.txt
```

3. Initialize database with sample data:
```bash
python reset_db.py
python seed_db.py
```

4. Start the backend server:
```bash
uvicorn app.main:app --reload --port 8000
```

### Frontend Setup

1. Navigate to frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
# or
bun install
```

3. Start development server:
```bash
npm run dev
# or
bun dev
```

4. Open browser at http://localhost:3000

## Default Credentials

- Admin: admin@dayflow.io / admin123
- Employee accounts are created via the seed script

## API Documentation

Once the backend is running, access:
- Swagger UI: http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## Environment Variables

Create a `.env` file in the project root:

```
DATABASE_URL=sqlite+aiosqlite:///./dayflow.db
SECRET_KEY=your-secret-key-here
DEBUG=true
```

## Development

### Running Tests
```bash
pytest
```

### Code Formatting
```bash
black app/
```

### Type Checking
```bash
mypy app/
```

## License

This project is licensed under the MIT License.
