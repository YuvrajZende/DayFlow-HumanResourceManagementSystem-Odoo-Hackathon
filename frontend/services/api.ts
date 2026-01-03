/**
 * HRMS API Service
 * 
 * Enterprise-grade API client for connecting the frontend to the FastAPI backend.
 * Includes authentication, error handling, and type-safe API calls.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// Token storage keys
const TOKEN_KEY = 'hrms_auth_token';
const USER_KEY = 'hrms_user';

/**
 * API Error class for typed error handling
 */
export class ApiError extends Error {
  constructor(
    public status: number,
    public message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Auth token management
 */
export const authStorage = {
  getToken: (): string | null => localStorage.getItem(TOKEN_KEY),
  setToken: (token: string): void => localStorage.setItem(TOKEN_KEY, token),
  removeToken: (): void => localStorage.removeItem(TOKEN_KEY),

  getUser: (): UserData | null => {
    const user = localStorage.getItem(USER_KEY);
    return user ? JSON.parse(user) : null;
  },
  setUser: (user: UserData): void => localStorage.setItem(USER_KEY, JSON.stringify(user)),
  removeUser: (): void => localStorage.removeItem(USER_KEY),

  clear: (): void => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },

  isAuthenticated: (): boolean => !!localStorage.getItem(TOKEN_KEY),
};

/**
 * Types
 */
export interface UserData {
  id: string;
  email: string;
  name: string;
  first_name?: string;
  last_name?: string;
  role: 'admin' | 'hr' | 'employee';
  employee_id?: string;
  avatar?: string;
  profile_picture_url?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterData {
  email: string;
  password: string;
  employee_id: string;
  first_name: string;
  last_name: string;
  role?: 'hr' | 'employee';
}

export interface Employee {
  id: number;
  employee_id: string;  // Changed from employee_code
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  department?: string;
  designation?: string;  // Changed from position
  phone?: string;
  joining_date?: string;  // Changed from hire_date
  is_active: boolean;
  profile_picture_url?: string;
  created_at: string;
}

export interface AttendanceRecord {
  id: number;
  employee_id: number;
  date: string;
  check_in: string | null;
  check_out: string | null;
  status: 'present' | 'absent' | 'half-day' | 'leave';
  hours_worked: number | null;
  notes?: string;
}

export interface LeaveRequest {
  id: number;
  employee_id: number;
  leave_type: 'paid' | 'sick' | 'unpaid' | 'maternity' | 'paternity';
  start_date: string;
  end_date: string;
  status: 'pending' | 'approved' | 'rejected';
  reason?: string;
  rejection_reason?: string;
  approved_by?: number;
  created_at: string;
}

export interface PayrollRecord {
  id: number;
  employee_id: number;
  period_start: string;
  period_end: string;
  basic_salary: string;
  bonus: string;
  deductions: string;
  net_salary: string;
  status: 'pending' | 'processed' | 'paid';
  payment_date?: string;
  created_at: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  per_page: number;
  pages: number;
}

/**
 * Core fetch wrapper with authentication and error handling
 */
async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = authStorage.getToken();

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  // Handle non-JSON responses
  const contentType = response.headers.get('content-type');
  const isJson = contentType?.includes('application/json');

  if (!response.ok) {
    if (response.status === 401) {
      // Token expired or invalid - clear auth state
      authStorage.clear();
      window.dispatchEvent(new CustomEvent('auth:logout'));
    }

    const error = isJson ? await response.json() : { detail: response.statusText };
    throw new ApiError(response.status, error.detail || 'An error occurred', error);
  }

  return isJson ? response.json() : ({} as T);
}

/**
 * Auth API
 */
export const authApi = {
  /**
   * Login with email and password
   * Note: This endpoint should be implemented in the backend
   */
  login: async (credentials: LoginCredentials): Promise<{ access_token: string; token_type: string; user: UserData }> => {
    const response = await apiFetch<{ access_token: string; token_type: string; user: UserData }>('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });

    authStorage.setToken(response.access_token);
    authStorage.setUser(response.user);

    return response;
  },

  /**
   * Register a new user
   */
  register: async (data: RegisterData): Promise<{ message: string }> => {
    return apiFetch('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  /**
   * Get current user profile
   */
  me: async (): Promise<UserData> => {
    return apiFetch('/api/v1/employees/me');
  },

  /**
   * Logout - clear local storage
   */
  logout: (): void => {
    authStorage.clear();
    window.dispatchEvent(new CustomEvent('auth:logout'));
  },

  /**
   * Verify if current token is valid
   */
  verify: async (): Promise<boolean> => {
    try {
      await apiFetch('/api/v1/employees/me');
      return true;
    } catch {
      return false;
    }
  },
};

/**
 * Employee API
 */
export const employeeApi = {
  /**
   * Get all employees (admin/hr only)
   */
  list: async (page = 1, perPage = 10): Promise<PaginatedResponse<Employee>> => {
    return apiFetch(`/api/v1/employees?skip=${(page - 1) * perPage}&limit=${perPage}`);
  },

  /**
   * Get employee by ID
   */
  getById: async (id: number | string): Promise<Employee> => {
    return apiFetch(`/api/v1/employees/${id}`);
  },

  /**
   * Get current user's profile
   */
  getMyProfile: async (): Promise<Employee> => {
    return apiFetch('/api/v1/employees/me');
  },

  /**
   * Update current user's profile
   */
  updateMyProfile: async (data: Partial<Employee>): Promise<Employee> => {
    return apiFetch('/api/v1/employees/me', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  /**
   * Create new employee (admin only)
   */
  create: async (data: Omit<Employee, 'id' | 'created_at'>): Promise<Employee> => {
    return apiFetch('/api/v1/employees', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  /**
   * Update employee (admin only)
   */
  update: async (id: number, data: Partial<Employee>): Promise<Employee> => {
    return apiFetch(`/api/v1/employees/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  /**
   * Delete employee (admin only)
   */
  delete: async (id: number): Promise<void> => {
    return apiFetch(`/api/v1/employees/${id}`, { method: 'DELETE' });
  },
};

/**
 * Attendance API
 */
export const attendanceApi = {
  /**
   * Check in
   */
  checkIn: async (notes?: string): Promise<AttendanceRecord> => {
    return apiFetch('/api/v1/attendance/check-in', {
      method: 'POST',
      body: JSON.stringify({ notes }),
    });
  },

  /**
   * Check out
   */
  checkOut: async (notes?: string): Promise<AttendanceRecord> => {
    return apiFetch('/api/v1/attendance/check-out', {
      method: 'POST',
      body: JSON.stringify({ notes }),
    });
  },

  /**
   * Get my attendance records
   */
  getMyAttendance: async (startDate?: string, endDate?: string): Promise<AttendanceRecord[]> => {
    const params = new URLSearchParams();
    if (startDate) params.append('start_date', startDate);
    if (endDate) params.append('end_date', endDate);

    return apiFetch(`/api/v1/attendance/my?${params}`);
  },

  /**
   * Get all attendance (admin/hr only)
   */
  list: async (page = 1, perPage = 10, date?: string): Promise<PaginatedResponse<AttendanceRecord>> => {
    const params = new URLSearchParams({
      skip: String((page - 1) * perPage),
      limit: String(perPage),
    });
    if (date) params.append('date', date);

    return apiFetch(`/api/v1/attendance?${params}`);
  },

  /**
   * Create manual attendance record (admin/hr only)
   */
  create: async (data: Omit<AttendanceRecord, 'id'>): Promise<AttendanceRecord> => {
    return apiFetch('/api/v1/attendance', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  /**
   * Update attendance record (admin/hr only)
   */
  update: async (id: number, data: Partial<AttendanceRecord>): Promise<AttendanceRecord> => {
    return apiFetch(`/api/v1/attendance/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
};

/**
 * Leave API
 */
export const leaveApi = {
  /**
   * Create leave request
   */
  create: async (data: {
    leave_type: string;
    start_date: string;
    end_date: string;
    reason?: string;
  }): Promise<LeaveRequest> => {
    return apiFetch('/api/v1/leave', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  /**
   * Get my leave requests
   */
  getMyLeaves: async (status?: string): Promise<LeaveRequest[]> => {
    const params = status ? `?status=${status}` : '';
    return apiFetch(`/api/v1/leave/my${params}`);
  },

  /**
   * Get all leave requests (admin/hr only)
   */
  list: async (page = 1, perPage = 10, status?: string): Promise<PaginatedResponse<LeaveRequest>> => {
    const params = new URLSearchParams({
      skip: String((page - 1) * perPage),
      limit: String(perPage),
    });
    if (status) params.append('status', status);

    return apiFetch(`/api/v1/leave?${params}`);
  },

  /**
   * Approve/Reject leave request (admin/hr only)
   */
  updateStatus: async (id: string, data: {
    status: 'approved' | 'rejected';
    rejection_reason?: string;
  }): Promise<LeaveRequest> => {
    return apiFetch(`/api/v1/leave/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  /**
   * Delete pending leave request
   */
  delete: async (id: number): Promise<void> => {
    return apiFetch(`/api/v1/leave/${id}`, { method: 'DELETE' });
  },
};

/**
 * Payroll API
 */
export const payrollApi = {
  /**
   * Get my payroll records
   */
  getMyPayroll: async (): Promise<PayrollRecord[]> => {
    return apiFetch('/api/v1/payroll/my');
  },

  /**
   * Get all payroll records (admin only)
   */
  list: async (page = 1, perPage = 10): Promise<PaginatedResponse<PayrollRecord>> => {
    return apiFetch(`/api/v1/payroll?skip=${(page - 1) * perPage}&limit=${perPage}`);
  },

  /**
   * Get payroll by employee (admin/hr only)
   */
  getByEmployee: async (employeeId: number): Promise<PayrollRecord[]> => {
    return apiFetch(`/api/v1/payroll/employee/${employeeId}`);
  },

  /**
   * Create payroll record (admin only)
   */
  create: async (data: Omit<PayrollRecord, 'id' | 'created_at' | 'net_salary'>): Promise<PayrollRecord> => {
    return apiFetch('/api/v1/payroll', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  /**
   * Update payroll record (admin only)
   */
  update: async (id: number, data: Partial<PayrollRecord>): Promise<PayrollRecord> => {
    return apiFetch(`/api/v1/payroll/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  /**
   * Delete payroll record (admin only)
   */
  delete: async (id: number): Promise<void> => {
    return apiFetch(`/api/v1/payroll/${id}`, { method: 'DELETE' });
  },
};

/**
 * Health API
 */
export const healthApi = {
  /**
   * Check if API is healthy
   */
  check: async (): Promise<{ status: string; version: string }> => {
    return apiFetch('/health');
  },

  /**
   * Full health check
   */
  full: async (): Promise<{
    status: string;
    version: string;
    components: Record<string, { status: string }>;
  }> => {
    return apiFetch('/health/full');
  },
};

/**
 * Dashboard API
 */
export const dashboardApi = {
  getStats: async (): Promise<any> => {
    return apiFetch('/api/v1/dashboard');
  }
};

// Default export with all APIs
export default {
  auth: authApi,
  employee: employeeApi,
  attendance: attendanceApi,
  leave: leaveApi,
  payroll: payrollApi,
  health: healthApi,
  dashboard: dashboardApi,
};
