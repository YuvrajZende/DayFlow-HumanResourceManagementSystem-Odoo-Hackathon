
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, desc, or_
from datetime import date, timedelta, datetime
from typing import List, Dict, Any

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.employee import Employee, EmployeeRole
from app.models.attendance import Attendance, AttendanceStatus
from app.models.leave import LeaveRequest, LeaveStatus
from app.models.payroll import Payroll

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

@router.get("/")
async def get_dashboard_stats(
    db: AsyncSession = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Get aggregated dashboard statistics.
    Returns different data based on user role (Admin vs Employee).
    """
    today = date.today()
    user_id = int(current_user["user_id"])
    role = current_user["role"]
    
    # 1. Base Stats
    stats = {}
    
    if role in [EmployeeRole.ADMIN, EmployeeRole.HR, "admin", "hr"]:
        # --- Admin Stats ---
        
        # Total Headcount
        res_count = await db.execute(select(func.count(Employee.id)).where(Employee.is_active == True))
        headcount = res_count.scalar() or 0
        
        # Pending Leaves
        res_leaves = await db.execute(select(func.count(LeaveRequest.id)).where(LeaveRequest.status == LeaveStatus.PENDING))
        pending_leaves = res_leaves.scalar() or 0
        
        # Attendance Today (Count present)
        res_attendance = await db.execute(
            select(func.count(Attendance.id)).where(
                Attendance.date == today,
                Attendance.status != AttendanceStatus.ABSENT
            )
        )
        present_today = res_attendance.scalar() or 0
        
        # Budget/Payroll (Sum of net_salary)
        # Note: This is monthly burn rate
        res_payroll = await db.execute(select(func.sum(Payroll.net_salary)))
        monthly_payroll = res_payroll.scalar() or 0
        
        stats = {
            "headcount": headcount,
            "pending_leaves": pending_leaves,
            "present_today": present_today,
            "monthly_payroll": float(monthly_payroll) if monthly_payroll else 0
        }
        
    else:
        # --- Employee Stats ---
        
        # Attendance Streak / Rate (Last 30 days)
        last_30 = today - timedelta(days=30)
        res_att_count = await db.execute(
            select(func.count(Attendance.id)).where(
                Attendance.employee_id == user_id,
                Attendance.date >= last_30,
                Attendance.status != AttendanceStatus.ABSENT
            )
        )
        days_present = res_att_count.scalar() or 0
        attendance_rate = int((days_present / 30) * 100) # Simple approx
        
        # Pending Leaves
        res_my_leaves = await db.execute(
            select(func.count(LeaveRequest.id)).where(
                LeaveRequest.employee_id == user_id,
                LeaveRequest.status == LeaveStatus.PENDING
            )
        )
        my_pending_leaves = res_my_leaves.scalar() or 0
        
        # Hours Worked (Last 30 days) - This is tricky as hours_worked is String.
        # We'll rely on the frontend to parse or just count days * 8 roughly? 
        # Actually checking 'hours_worked' column is string "8.5".
        # Let's skip complex sum for hackathon speed and just return days * 8.
        hours_tracked = days_present * 8 
        
        stats = {
            "attendance_rate": attendance_rate,
            "leave_balance": 15, # Mock balance for now
            "hours_tracked": hours_tracked,
            "next_payout": (today.replace(day=1) + timedelta(days=32)).replace(day=1) - timedelta(days=1) # End of month
        }

    # 2. Graph Data (Activity)
    # Get last 7 days metrics
    dates = [today - timedelta(days=i) for i in range(6, -1, -1)]
    chart_data = []
    
    for d in dates:
        # For Admin: Total Present employees
        if role in [EmployeeRole.ADMIN, EmployeeRole.HR, "admin", "hr"]:
            res = await db.execute(
                select(func.count(Attendance.id)).where(
                    Attendance.date == d,
                    Attendance.status != AttendanceStatus.ABSENT
                )
            )
            count = res.scalar() or 0
        else:
            # For Employee: 1 if present, 0 if not (binary graph?)
            # Maybe return hours worked?
            res = await db.execute(
                select(Attendance).where(
                    Attendance.employee_id == user_id,
                    Attendance.date == d
                )
            )
            att = res.scalar_one_or_none()
            count = float(att.hours_worked) if att and att.hours_worked else 0

        chart_data.append({
            "name": d.strftime("%a"),
            "active": count
        })

    # 3. Recent Log (Combined Activity)
    logs = []
    
    # Recent Check-ins
    query_att = select(Attendance).order_by(desc(Attendance.created_at)).limit(5)
    if role not in [EmployeeRole.ADMIN, EmployeeRole.HR, "admin", "hr"]:
         query_att = query_att.where(Attendance.employee_id == user_id)
         
    res_att = await db.execute(query_att)
    recent_attendance = res_att.scalars().all()
    
    for att in recent_attendance:
        logs.append({
            "t": "Check-in",
            "d": att.created_at, # Frontend will fmt
            "status": "Success",
            "type": "attendance"
        })

    # Recent Leaves
    query_leave = select(LeaveRequest).order_by(desc(LeaveRequest.created_at)).limit(5)
    if role not in [EmployeeRole.ADMIN, EmployeeRole.HR, "admin", "hr"]:
         query_leave = query_leave.where(LeaveRequest.employee_id == user_id)

    res_leave = await db.execute(query_leave)
    recent_leaves = res_leave.scalars().all()
    
    for leave in recent_leaves:
        logs.append({
            "t": f"Leave: {leave.leave_type.value.title()}",
            "d": leave.created_at,
            "status": "Notice" if leave.status == LeaveStatus.PENDING else "Info",
            "type": "leave"
        })
        
    # Sort and slice
    logs.sort(key=lambda x: x["d"], reverse=True)
    logs = logs[:5]

    return {
        "stats": stats,
        "chart_data": {'7d': chart_data}, # Support 7d only for MVP
        "logs": logs
    }
