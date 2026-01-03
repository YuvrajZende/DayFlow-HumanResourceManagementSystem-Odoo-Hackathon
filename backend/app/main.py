from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from app.database import get_db
from app.models.user import User, Employee, Attendance, Leave, Payroll
from app.schemas.employee import (
    EmployeeCreate, EmployeeResponse,
    AttendanceCreate, AttendanceResponse,
    LeaveCreate, LeaveResponse,
    PayrollCreate, PayrollResponse
)

# Initialize FastAPI app
app = FastAPI(title="Dayflow HRMS API", version="1.0")

# Setup CORS for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==================== EMPLOYEE ROUTES ====================

@app.post("/api/employees", response_model=EmployeeResponse)
def create_employee(emp: EmployeeCreate, db: Session = Depends(get_db)):
    """Create a new employee"""
    try:
        # Create user account
        user = User(
            employee_id=emp.employee_id,
            email=emp.email,
            full_name=emp.full_name
        )
        db.add(user)
        db.flush()
        
        # Create employee profile
        employee = Employee(
            user_id=user.id,
            phone=emp.phone,
            department=emp.department,
            designation=emp.designation,
            hire_date=emp.hire_date,
            salary=emp.salary
        )
        db.add(employee)
        db.commit()
        db.refresh(employee)
        
        return {
            "id": employee.id,
            "employee_id": user.employee_id,
            "email": user.email,
            "full_name": user.full_name,
            **emp.model_dump(exclude={"employee_id", "email", "full_name"})
        }
    
    except IntegrityError as e:
        db.rollback()
        if "employee_id" in str(e.orig):
            raise HTTPException(status_code=400, detail=f"Employee ID {emp.employee_id} already exists")
        elif "email" in str(e.orig):
            raise HTTPException(status_code=400, detail=f"Email {emp.email} already exists")
        else:
            raise HTTPException(status_code=400, detail="Duplicate entry error")
    
    except SQLAlchemyError as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Unexpected error: {str(e)}")


@app.get("/api/employees", response_model=list[EmployeeResponse])
def get_all_employees(db: Session = Depends(get_db)):
    """Get all employees"""
    try:
        query = text("""
            SELECT e.id, u.employee_id, u.email, u.full_name,
                   e.phone, e.department, e.designation, e.hire_date, e.salary
            FROM employees e
            JOIN users u ON e.user_id = u.id
            WHERE u.is_active = true
            ORDER BY e.id DESC
        """)
        result = db.execute(query)
        return [dict(row._mapping) for row in result]
    
    except SQLAlchemyError as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching employees: {str(e)}")


@app.get("/api/employees/{employee_id}")
def get_employee(employee_id: str, db: Session = Depends(get_db)):
    """Get single employee details"""
    try:
        user = db.query(User).filter(User.employee_id == employee_id).first()
        if not user:
            raise HTTPException(status_code=404, detail=f"Employee {employee_id} not found")
        
        employee = db.query(Employee).filter(Employee.user_id == user.id).first()
        if not employee:
            raise HTTPException(status_code=404, detail="Employee profile not found")
        
        return {
            "id": employee.id,
            "employee_id": user.employee_id,
            "email": user.email,
            "full_name": user.full_name,
            "phone": employee.phone,
            "department": employee.department,
            "designation": employee.designation,
            "hire_date": employee.hire_date,
            "salary": employee.salary
        }
    
    except HTTPException:
        raise
    
    except SQLAlchemyError as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching employee: {str(e)}")


# ==================== ATTENDANCE ROUTES ====================

@app.post("/api/attendance", response_model=AttendanceResponse)
def mark_attendance(att: AttendanceCreate, db: Session = Depends(get_db)):
    """Mark attendance for a day"""
    try:
        attendance = Attendance(**att.model_dump())
        db.add(attendance)
        db.commit()
        db.refresh(attendance)
        return attendance
    
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Attendance already marked for this date")
    
    except SQLAlchemyError as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error marking attendance: {str(e)}")


@app.get("/api/attendance/{employee_id}", response_model=list[AttendanceResponse])
def get_attendance_records(employee_id: str, db: Session = Depends(get_db)):
    """Get attendance history by employee ID"""
    try:
        # First get the user by employee_id
        user = db.query(User).filter(User.employee_id == employee_id).first()
        if not user:
            raise HTTPException(status_code=404, detail=f"Employee {employee_id} not found")
        
        # Then get attendance records
        records = db.query(Attendance).filter(
            Attendance.user_id == user.id
        ).order_by(Attendance.date.desc()).all()
        return records
    
    except HTTPException:
        raise
    
    except SQLAlchemyError as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching attendance: {str(e)}")


# ==================== LEAVE ROUTES ====================

@app.post("/api/leaves", response_model=LeaveResponse)
def apply_leave(leave: LeaveCreate, db: Session = Depends(get_db)):
    """Submit leave request"""
    try:
        new_leave = Leave(**leave.model_dump())
        db.add(new_leave)
        db.commit()
        db.refresh(new_leave)
        return new_leave
    
    except SQLAlchemyError as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error applying leave: {str(e)}")


@app.get("/api/leaves", response_model=list[LeaveResponse])
def get_all_leaves(status: str = None, db: Session = Depends(get_db)):
    """Get all leave requests with optional status filter"""
    try:
        query = db.query(Leave)
        if status:
            query = query.filter(Leave.status == status)
        return query.order_by(Leave.created_at.desc()).all()
    
    except SQLAlchemyError as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching leaves: {str(e)}")


@app.put("/api/leaves/{leave_id}/approve")
def approve_leave_request(leave_id: int, db: Session = Depends(get_db)):
    """Approve a leave request"""
    try:
        leave = db.query(Leave).filter(Leave.id == leave_id).first()
        if not leave:
            raise HTTPException(status_code=404, detail="Leave not found")
        
        leave.status = "approved"
        db.commit()
        return {"message": "Leave approved successfully"}
    
    except HTTPException:
        raise
    
    except SQLAlchemyError as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error approving leave: {str(e)}")


@app.put("/api/leaves/{leave_id}/reject")
def reject_leave_request(leave_id: int, comments: str = "", db: Session = Depends(get_db)):
    """Reject a leave request"""
    try:
        leave = db.query(Leave).filter(Leave.id == leave_id).first()
        if not leave:
            raise HTTPException(status_code=404, detail="Leave not found")
        
        leave.status = "rejected"
        leave.admin_comments = comments
        db.commit()
        return {"message": "Leave rejected"}
    
    except HTTPException:
        raise
    
    except SQLAlchemyError as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error rejecting leave: {str(e)}")


# ==================== PAYROLL ROUTES ====================

@app.post("/api/payroll", response_model=PayrollResponse)
def create_payroll_record(pay: PayrollCreate, db: Session = Depends(get_db)):
    """Create monthly payroll"""
    try:
        net_salary = pay.base_salary + pay.bonus - pay.deductions
        payroll = Payroll(
            **pay.model_dump(),
            net_salary=net_salary
        )
        db.add(payroll)
        db.commit()
        db.refresh(payroll)
        return payroll
    
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=400, detail="Payroll record already exists for this period")
    
    except SQLAlchemyError as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error creating payroll: {str(e)}")


@app.get("/api/payroll/{employee_id}", response_model=list[PayrollResponse])
def get_payroll_history(employee_id: str, db: Session = Depends(get_db)):
    """Get employee payroll history by employee ID"""
    try:
        # First get the user by employee_id
        user = db.query(User).filter(User.employee_id == employee_id).first()
        if not user:
            raise HTTPException(status_code=404, detail=f"Employee {employee_id} not found")
        
        # Then get payroll records
        records = db.query(Payroll).filter(
            Payroll.user_id == user.id
        ).order_by(Payroll.year.desc(), Payroll.month.desc()).all()
        return records
    
    except HTTPException:
        raise
    
    except SQLAlchemyError as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching payroll: {str(e)}")


# ==================== DASHBOARD ROUTES ====================

@app.get("/api/dashboard/stats")
def get_dashboard_stats(db: Session = Depends(get_db)):
    """Get dashboard statistics"""
    try:
        total_employees = db.query(User).filter(User.is_active == True).count()
        pending_leaves = db.query(Leave).filter(Leave.status == "pending").count()
        
        return {
            "total_employees": total_employees,
            "pending_leaves": pending_leaves
        }
    
    except SQLAlchemyError as e:
        raise HTTPException(status_code=500, detail=f"Database error: {str(e)}")
    
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching dashboard stats: {str(e)}")


# ==================== HEALTH CHECK ====================

@app.get("/")
def root():
    return {
        "message": "Dayflow HRMS API",
        "status": "running",
        "docs": "/docs"
    }


@app.get("/api/health")
def health_check():
    return {"status": "healthy"}


# Run the application
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, reload=True)
