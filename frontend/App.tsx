/**
 * Dayflow HRMS - Main Application
 * 
 * Enterprise Human Resource Management System
 * Connected to FastAPI backend with Auth.js authentication
 */

import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import Profile from './components/Profile';
import Attendance from './components/Attendance';
import LeaveManagement from './components/LeaveManagement';
import Payroll from './components/Payroll';
import Employees from './components/Employees';
import Settings from './components/Settings';
import Auth from './components/Auth';
import { NavigationItem, UserProfile, UserRole } from './types';
import { authStorage } from './services/api';
import { healthApi } from './services/api';

// Loading spinner component
const LoadingScreen: React.FC = () => (
  <div className="min-h-screen bg-black flex items-center justify-center">
    <div className="text-center space-y-4">
      <div className="w-16 h-16 border-4 border-neutral-800 border-t-white rounded-full animate-spin mx-auto" />
      <p className="text-neutral-500 font-medium">Loading Dayflow...</p>
    </div>
  </div>
);

// API status indicator
const ApiStatus: React.FC<{ isConnected: boolean }> = ({ isConnected }) => (
  <div className={`fixed bottom-4 right-4 px-3 py-2 rounded-full text-xs font-medium flex items-center gap-2 z-50 ${isConnected
    ? 'bg-green-500/10 text-green-400 border border-green-500/20'
    : 'bg-red-500/10 text-red-400 border border-red-500/20'
    }`}>
    <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
    {isConnected ? 'API Connected' : 'API Disconnected'}
  </div>
);

const App: React.FC = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isApiConnected, setIsApiConnected] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<NavigationItem>('Dashboard');

  // Check API connection on mount
  useEffect(() => {
    const checkApiHealth = async () => {
      try {
        const health = await healthApi.check();
        setIsApiConnected(health.status === 'healthy');
      } catch {
        setIsApiConnected(false);
      }
    };

    checkApiHealth();
    // Check API health every 30 seconds
    const interval = setInterval(checkApiHealth, 30000);
    return () => clearInterval(interval);
  }, []);

  // Check for existing session on mount
  useEffect(() => {
    const checkSession = async () => {
      const storedUser = authStorage.getUser();
      const token = authStorage.getToken();

      if (storedUser && token) {
        // Convert stored user to UserProfile format
        setUser({
          id: storedUser.employee_id || storedUser.id,
          name: storedUser.name,
          email: storedUser.email,
          role: storedUser.role === 'admin' || storedUser.role === 'hr' ? 'Admin' : 'Employee',
          jobTitle: storedUser.role === 'admin' ? 'System Administrator' :
            storedUser.role === 'hr' ? 'HR Manager' : 'Team Member',
          department: storedUser.role === 'admin' ? 'IT' :
            storedUser.role === 'hr' ? 'Human Resources' : 'General',
          salary: 'N/A',
          avatar: storedUser.avatar || storedUser.profile_picture_url
        });
        setIsLoggedIn(true);
      }

      setIsLoading(false);
    };

    checkSession();

    // Listen for logout events
    const handleLogout = () => {
      setIsLoggedIn(false);
      setUser(null);
    };

    // Listen for profile update events
    const handleProfileUpdate = () => {
      const storedUser = authStorage.getUser();
      if (storedUser) {
        setUser({
          id: storedUser.employee_id || storedUser.id,
          name: storedUser.name,
          email: storedUser.email,
          role: storedUser.role === 'admin' || storedUser.role === 'hr' ? 'Admin' : 'Employee',
          jobTitle: storedUser.role === 'admin' ? 'System Administrator' :
            storedUser.role === 'hr' ? 'HR Manager' : 'Team Member',
          department: storedUser.role === 'admin' ? 'IT' :
            storedUser.role === 'hr' ? 'Human Resources' : 'General',
          salary: 'N/A',
          avatar: storedUser.avatar || storedUser.profile_picture_url
        });
      }
    };

    window.addEventListener('auth:logout', handleLogout);
    window.addEventListener('profile:updated', handleProfileUpdate);
    return () => {
      window.removeEventListener('auth:logout', handleLogout);
      window.removeEventListener('profile:updated', handleProfileUpdate);
    };
  }, []);

  const handleLogin = () => {
    // Session is already stored by Auth component
    const storedUser = authStorage.getUser();

    if (storedUser) {
      setUser({
        id: storedUser.employee_id || storedUser.id,
        name: storedUser.name,
        email: storedUser.email,
        role: storedUser.role === 'admin' || storedUser.role === 'hr' ? 'Admin' : 'Employee',
        jobTitle: storedUser.role === 'admin' ? 'Senior HR Manager' :
          storedUser.role === 'hr' ? 'HR Manager' : 'Team Member',
        department: storedUser.role === 'admin' ? 'People Operations' :
          storedUser.role === 'hr' ? 'Human Resources' : 'Product',
        salary: storedUser.role === 'admin' ? '$85,000/year' : '$65,000/year',
        avatar: storedUser.avatar || storedUser.profile_picture_url
      });
      setIsLoggedIn(true);
    }
  };

  const handleLogout = () => {
    authStorage.clear();
    setIsLoggedIn(false);
    setUser(null);
    setActiveTab('Dashboard');
  };

  const toggleRole = () => {
    if (user) {
      const newRole = user.role === 'Admin' ? 'Employee' : 'Admin';
      const updatedUser = {
        ...user,
        role: newRole as UserRole,
        jobTitle: newRole === 'Admin' ? 'Senior HR Manager' : 'Team Member',
        department: newRole === 'Admin' ? 'People Operations' : 'Product'
      };

      setUser(updatedUser);

      // Update stored user
      const userData: import('./services/api').UserData = {
        id: updatedUser.id,
        email: updatedUser.email,
        name: updatedUser.name,
        role: newRole === 'Admin' ? 'admin' as const : 'employee' as const,
        employee_id: updatedUser.id
      };
      authStorage.setUser(userData);
    }
  };

  // Show loading screen
  if (isLoading) {
    return <LoadingScreen />;
  }

  // Show auth screen
  if (!isLoggedIn || !user) {
    return <Auth onLogin={handleLogin} />;
  }

  const renderContent = () => {
    switch (activeTab) {
      case 'Dashboard':
        return <Dashboard user={user} />;
      case 'Profile':
        return <Profile user={user} />;
      case 'Attendance':
        return <Attendance role={user.role} />;
      case 'Leave':
        return <LeaveManagement role={user.role} />;
      case 'Payroll':
        return <Payroll role={user.role} />;
      case 'Employees':
        return user.role === 'Admin' ? <Employees /> : (
          <div className="flex items-center justify-center h-full">
            <div className="text-center space-y-2">
              <h1 className="text-2xl font-bold text-white tracking-tight">Access Denied</h1>
              <p className="text-neutral-500 font-medium">Admin access required for this module.</p>
            </div>
          </div>
        );
      case 'Settings':
        return <Settings role={user.role} />;
      default:
        return (
          <div className="flex items-center justify-center h-full">
            <div className="text-center space-y-2">
              <h1 className="text-2xl font-bold text-white tracking-tight">{activeTab}</h1>
              <p className="text-neutral-500 font-medium">Module coming soon to Dayflow.</p>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="flex h-screen bg-black text-neutral-200 overflow-hidden font-inter">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        user={user}
        onLogout={handleLogout}
        onToggleRole={toggleRole}
      />
      <main className="flex-1 overflow-y-auto p-10 border-l border-neutral-900">
        <div className="max-w-7xl mx-auto h-full">
          {renderContent()}
        </div>
      </main>

      {/* API Status Indicator (only in dev) */}
      {import.meta.env.DEV && <ApiStatus isConnected={isApiConnected} />}
    </div>
  );
};

export default App;
