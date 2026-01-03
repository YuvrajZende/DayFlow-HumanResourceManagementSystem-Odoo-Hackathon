
import React from 'react';
import { 
  LayoutDashboard, 
  UserCircle, 
  Clock, 
  CalendarDays, 
  Wallet, 
  Users, 
  LogOut,
  ShieldCheck,
  Zap,
  Settings as SettingsIcon
} from 'lucide-react';
import { NavigationItem, UserProfile } from '../types';

interface SidebarProps {
  activeTab: NavigationItem;
  setActiveTab: (tab: NavigationItem) => void;
  user: UserProfile;
  onLogout: () => void;
  onToggleRole: () => void;
}

const NavItem: React.FC<{
  id: NavigationItem;
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: (id: NavigationItem) => void;
}> = ({ id, icon, label, active, onClick }) => (
  <button
    onClick={() => onClick(id)}
    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-all duration-200 ${
      active 
        ? 'bg-neutral-900 text-white shadow-sm border border-neutral-800/50' 
        : 'text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900/30'
    }`}
  >
    {icon}
    <span className="text-sm font-medium">{label}</span>
  </button>
);

const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab, user, onLogout, onToggleRole }) => {
  return (
    <aside className="w-64 flex flex-col h-full bg-black p-5 gap-8 border-r border-neutral-900">
      {/* Branding */}
      <div className="flex items-center gap-2.5 px-3">
        <div className="w-5 h-5 border-2 border-white rounded-full flex items-center justify-center">
          <div className="w-1.5 h-1.5 bg-white rounded-full" />
        </div>
        <span className="font-bold text-lg text-white tracking-tight">Dayflow</span>
      </div>

      <div className="flex flex-col gap-8 overflow-y-auto no-scrollbar">
        {/* Main Section */}
        <section>
          <h3 className="text-[10px] uppercase tracking-widest text-neutral-600 font-bold px-3 mb-3">Workspace</h3>
          <div className="space-y-1">
            <NavItem id="Dashboard" icon={<LayoutDashboard size={18} />} label="Overview" active={activeTab === 'Dashboard'} onClick={setActiveTab} />
            <NavItem id="Profile" icon={<UserCircle size={18} />} label="My Profile" active={activeTab === 'Profile'} onClick={setActiveTab} />
            <NavItem id="Attendance" icon={<Clock size={18} />} label="Attendance" active={activeTab === 'Attendance'} onClick={setActiveTab} />
            <NavItem id="Leave" icon={<CalendarDays size={18} />} label="Time Off" active={activeTab === 'Leave'} onClick={setActiveTab} />
            <NavItem id="Payroll" icon={<Wallet size={18} />} label="Payroll" active={activeTab === 'Payroll'} onClick={setActiveTab} />
          </div>
        </section>

        {user.role === 'Admin' && (
          <section>
            <h3 className="text-[10px] uppercase tracking-widest text-neutral-600 font-bold px-3 mb-3">Admin</h3>
            <div className="space-y-1">
              <NavItem id="Employees" icon={<Users size={18} />} label="Manage Team" active={activeTab === 'Employees'} onClick={setActiveTab} />
            </div>
          </section>
        )}
      </div>

      {/* Footer */}
      <div className="mt-auto pt-6 space-y-4">
        <div className="p-3 bg-neutral-900/30 border border-neutral-900 rounded-xl space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-neutral-800 to-neutral-700 flex items-center justify-center text-white font-bold text-xs">
              {user.name.charAt(0)}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-bold text-white truncate">{user.name}</span>
              <span className="text-[10px] text-neutral-500 font-medium flex items-center gap-1">
                <ShieldCheck size={10} className={user.role === 'Admin' ? 'text-blue-400' : ''} />
                {user.role}
              </span>
            </div>
          </div>
          <button 
            onClick={onToggleRole}
            className="w-full flex items-center justify-center gap-2 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded-lg text-[10px] font-bold transition-all"
          >
            <Zap size={10} /> {user.role === 'Admin' ? 'View as Employee' : 'Switch to Admin'}
          </button>
        </div>
        
        <div className="space-y-1">
          <button 
            onClick={() => setActiveTab('Settings')}
            className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium transition-all ${
              activeTab === 'Settings' 
                ? 'bg-neutral-900 text-white rounded-lg' 
                : 'text-neutral-500 hover:text-neutral-200'
            }`}
          >
            <SettingsIcon size={18} /> Settings
          </button>
          <button 
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-3 py-2 text-neutral-500 hover:text-red-400 text-sm font-medium transition-colors"
          >
            <LogOut size={18} /> Sign Out
          </button>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
