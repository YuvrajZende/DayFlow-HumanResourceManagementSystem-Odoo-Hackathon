# Dayflow HRMS Backend - Setup Guide

## Quick Setup (5 steps)

### 1. Create Database Tables in Supabase

1. Go to https://supabase.com/dashboard
2. Select your project
3. Click **SQL Editor** → **New Query**
4. Open `database_schema.sql` and copy all the SQL
5. Paste in SQL Editor and click **RUN**

### 2. Install Dependencies

```bash
cd backend
pip install fastapi uvicorn sqlalchemy psycopg2 python-dotenv pydantic
```

### 3. Configure Database

Make sure your `.env` file has the correct DATABASE_URL:
```
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@db.xxxxx.supabase.co:5432/postgres
```

### 4. Run the Server

```bash
python -m app.main
```

Or:
```bash
uvicorn app.main:app --reload
```

### 5. Test the API

Open: http://localhost:8000/docs

---

## API Endpoints

### Employees
- `POST /api/employees` - Create employee
- `GET /api/employees` - List all
- `GET /api/employees/{id}` - Get one

### Attendance  
- `POST /api/attendance` - Mark attendance
- `GET /api/attendance/{user_id}` - View history

### Leaves
- `POST /api/leaves` - Apply
- `GET /api/leaves?status=pending` - View all
- `PUT /api/leaves/{id}/approve` - Approve
- `PUT /api/leaves/{id}/reject` - Reject

### Payroll
- `POST /api/payroll` - Create
- `GET /api/payroll/{user_id}` - View

### Dashboard
- `GET /api/dashboard/stats` - Statistics

---

## Project Structure

```
backend/
├── app/
│   ├── main.py          # All API routes
│   ├── database.py      # DB connection
│   ├── models/
│   │   └── user.py      # All database models
│   └── schemas/
│       └── employee.py  # All request/response schemas
└── .env                 # Database config
```

---

## Troubleshooting

**Database connection failed?**
- Check DATABASE_URL in `.env`
- URL-encode special characters in password
- Run: `python test_connection.py`

**ModuleNotFoundError?**
- Install dependencies: `pip install -r requirements.txt`

**Tables don't exist?**
- Run the SQL in Supabase SQL Editor
- Verify in Supabase → Table Editor
