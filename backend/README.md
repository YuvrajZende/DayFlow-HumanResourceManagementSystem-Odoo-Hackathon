# Dayflow HRMS Backend

Clean, simple HRMS backend built with FastAPI and Supabase PostgreSQL.

## Team
- Yuvraj Zende - Backend Developer
- Nevil Choksi - Full Stack Developer
- Vinay Yadav - Frontend Developer
- Vinith Pandey - Product Manager

## Features
✅ Employee Management  
✅ Attendance Tracking  
✅ Leave Management  
✅ Payroll System  
✅ Dashboard Analytics

## Quick Start

### 1. Setup Database
Run `database_schema.sql` in Supabase SQL Editor

### 2. Install Dependencies
```bash
pip install -r requirements.txt
```

### 3. Configure
Create `.env` file with your Supabase credentials:
```
DATABASE_URL=postgresql://postgres:PASSWORD@db.xxxxx.supabase.co:5432/postgres
```

### 4. Run
```bash
uvicorn app.main:app --reload
```

Visit: http://localhost:8000/docs

## Project Structure
```
backend/
├── app/
│   ├── main.py          # All API routes
│   ├── database.py      # DB connection
│   ├── models/
│   │   └── user.py      # Database models
│   └── schemas/
│       └── employee.py  # Request/Response schemas
├── database_schema.sql  # Database schema
├── requirements.txt     # Dependencies
└── README.md
```

## Tech Stack
- **Backend**: FastAPI
- **Database**: Supabase (PostgreSQL)
- **ORM**: SQLAlchemy
- **Validation**: Pydantic

## API Endpoints
- `GET/POST /api/employees` - Employee management
- `GET/POST /api/attendance` - Attendance tracking
- `GET/POST /api/leaves` - Leave management
- `GET/PUT /api/leaves/{id}/approve` - Leave approval
- `GET/POST /api/payroll` - Payroll management
- `GET /api/dashboard/stats` - Dashboard statistics

Full API documentation: http://localhost:8000/docs
