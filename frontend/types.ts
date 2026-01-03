
export type NavigationItem = 'Dashboard' | 'Profile' | 'Attendance' | 'Leave' | 'Payroll' | 'Employees' | 'Settings';
export type UserRole = 'Admin' | 'Employee';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  jobTitle: string;
  department: string;
  salary: string;
  avatar?: string;
}

export interface AttendanceRecord {
  id: string;
  employeeName: string;
  date: string;
  checkIn: string;
  checkOut: string;
  status: 'Present' | 'Absent' | 'Half-day' | 'Leave';
}

export interface LeaveRequest {
  id: string;
  employeeName: string;
  type: 'Paid' | 'Sick' | 'Unpaid';
  startDate: string;
  endDate: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reason: string;
}

export interface TableRow {
  id: string;
  header: string;
  sectionType: string;
  status: 'In Process' | 'Done';
  target: number;
  limit: number;
  reviewer: string;
}

export interface StatCardProps {
  label: string;
  value: string;
  trend: string;
  trendType: 'up' | 'down';
  subtext: string;
  description: string;
}
