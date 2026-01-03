
import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Users,
  Search,
  ShieldCheck,
  UserPlus,
  Trash2,
  Edit,
  X,
  Check,
  Zap,
  ChevronDown,
  AlertTriangle,
  Loader2
} from 'lucide-react';
import { employeeApi, authApi } from '../services/api';

interface TeamMember {
  id: string;
  dbId?: any; // To store the actual database ID
  name: string;
  email: string;
  role: string;
  department: string;
  status: 'Active' | 'Remote' | 'On Leave' | 'Idle';
  avatar?: string;
}



const DEPARTMENTS = ['Engineering', 'Product', 'Sales', 'Operations', 'Design', 'Marketing'];

const CustomDropdown: React.FC<{
  label: string;
  value: string;
  options: string[];
  onChange: (val: string) => void;
}> = ({ label, value, options, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="space-y-2 relative" ref={containerRef}>
      <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">{label}</label>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full bg-black border border-neutral-800 text-white rounded-xl px-4 py-3.5 text-left flex justify-between items-center focus:outline-none focus:border-neutral-600 transition-all hover:bg-neutral-900/30"
      >
        <span className={value ? 'text-white font-medium' : 'text-neutral-500 font-medium'}>{value || 'Select Dept'}</span>
        <ChevronDown size={16} className={`text-neutral-500 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-[#0d0d0d] border border-neutral-800 rounded-xl shadow-2xl z-50 py-2 animate-in fade-in slide-in-from-top-2 duration-150">
          {options.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => { onChange(opt); setIsOpen(false); }}
              className={`w-full px-4 py-2.5 text-left text-sm font-medium transition-colors ${value === opt ? 'bg-neutral-800 text-white' : 'text-neutral-400 hover:bg-neutral-900 hover:text-white'
                }`}
            >
              {opt}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

const Employees: React.FC = () => {
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [deletingMember, setDeletingMember] = useState<TeamMember | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [memberForm, setMemberForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    role: '',
    department: '',
    employee_id: ''
  });

  // Fetch employees on mount
  const fetchEmployees = async () => {
    setIsLoading(true);
    try {
      const response = await employeeApi.list(1, 100) as any; // Fetch up to 100 for now
      // Backend returns { employees: [], total }, not { items: [] }
      const empList = response.employees || response.items || (Array.isArray(response) ? response : []);
      const employees = empList.map((emp: any) => ({
        id: emp.employee_id || emp.id, // employee_id is the string ID, id is the DB int
        dbId: emp.id, // Store DB ID for updates
        name: `${emp.first_name} ${emp.last_name}`,
        email: emp.email,
        role: emp.role || 'Employee',
        department: emp.department || 'General',
        status: (emp.is_active ? 'Active' : 'Idle') as 'Active' | 'Remote' | 'On Leave' | 'Idle',
      }));
      setTeam(employees);
    } catch (error) {
      console.error('Failed to fetch employees:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchEmployees();
  }, []);

  useEffect(() => {
    if (editingMember) {
      const [firstName, ...lastNameParts] = editingMember.name.split(' ');
      setMemberForm({
        first_name: firstName || '',
        last_name: lastNameParts.join(' ') || '',
        email: editingMember.email,
        role: editingMember.role,
        department: editingMember.department,
        employee_id: editingMember.id
      });
    } else {
      setMemberForm({ first_name: '', last_name: '', email: '', role: '', department: '', employee_id: '' });
    }
  }, [editingMember]);

  const filteredTeam = useMemo(() => {
    return team.filter(m =>
      m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.role.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.department.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [team, searchTerm]);

  const handleDeleteConfirm = async () => {
    if (deletingMember && deletingMember.dbId) {
      try {
        await employeeApi.delete(deletingMember.dbId);
        setTeam(prev => prev.filter(m => m.id !== deletingMember.id));
        setDeletingMember(null);
      } catch (error) {
        console.error('Failed to delete employee:', error);
        alert('Failed to delete employee');
      }
    }
  };

  const handleSaveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingMember && editingMember.dbId) {
        // Update existing
        await employeeApi.update(editingMember.dbId, {
          first_name: memberForm.first_name,
          last_name: memberForm.last_name,
          email: memberForm.email,
          role: memberForm.role.toLowerCase() as any, // backend expects lowercase/enum
          department: memberForm.department,
          employee_id: memberForm.employee_id // Fixed: was employee_code
        });
      } else {
        // Create new
        const newId = memberForm.employee_id || `EMP-${Math.floor(Math.random() * 90000) + 10000}`;
        await authApi.register({
          email: memberForm.email,
          password: 'PassWord123!', // Default password for new users
          employee_id: newId,
          first_name: memberForm.first_name,
          last_name: memberForm.last_name,
          role: 'employee' // Default role for registration via UI
        });
      }

      // Refresh list
      await fetchEmployees();
      setIsAddModalOpen(false);
      setEditingMember(null);
      setMemberForm({ first_name: '', last_name: '', email: '', role: '', department: '', employee_id: '' });

    } catch (error) {
      console.error('Failed to save employee:', error);
      alert('Failed to save employee. Check console for details.');
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20 max-w-7xl mx-auto">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Team Directory</h1>
          <p className="text-sm text-neutral-500 font-medium mt-1">Manage staff, roles, and access.</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative group">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500 transition-colors group-focus-within:text-white" />
            <input
              type="text"
              placeholder="Filter names..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-[#0a0a0a] border border-neutral-900 text-white text-sm rounded-xl py-2.5 pl-10 pr-4 w-64 focus:outline-none focus:border-neutral-700 transition-all shadow-inner"
            />
          </div>
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-2 bg-white text-black px-6 py-2.5 rounded-xl text-sm font-black transition-all hover:bg-neutral-200 active:scale-95 shadow-xl"
          >
            <UserPlus size={18} />
            Onboard
          </button>
        </div>
      </header>

      {isLoading ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <SummaryCard label="Headcount" value={team.length.toString()} icon={<Users size={16} />} />
            <SummaryCard label="Engineering" value={team.filter(m => m.department === 'Engineering').length.toString()} icon={<Zap size={16} />} />
            <SummaryCard label="Product" value={team.filter(m => m.department === 'Product').length.toString()} icon={<ShieldCheck size={16} />} />
            <SummaryCard label="Active Now" value={team.filter(m => m.status === 'Active').length.toString()} icon={<Check size={16} />} />
          </div>

          <div className="bg-[#0a0a0a] border border-neutral-900 rounded-2xl overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-black/40 border-b border-neutral-900 text-[10px] font-black text-neutral-500 uppercase tracking-widest">
                    <th className="px-8 py-5">Profile</th>
                    <th className="px-8 py-5">Organization</th>
                    <th className="px-8 py-5">Status</th>
                    <th className="px-8 py-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="text-sm">
                  {filteredTeam.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-8 py-8 text-center text-neutral-500">
                        No employees found. Onboard someone to get started!
                      </td>
                    </tr>
                  ) : (
                    filteredTeam.map((member) => (
                      <tr key={member.id} className="border-b border-neutral-900/40 hover:bg-neutral-900/20 transition-all group">
                        <td className="px-8 py-6">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-center font-bold text-neutral-400 group-hover:border-neutral-600 transition-all group-hover:scale-110">
                              {member.name.charAt(0)}
                            </div>
                            <div className="flex flex-col">
                              <span className="font-bold text-neutral-200 group-hover:text-white transition-colors">{member.name}</span>
                              <span className="text-[10px] text-neutral-500 font-bold uppercase tracking-tighter">{member.email}</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-8 py-6">
                          <div className="flex flex-col">
                            <span className="text-xs text-white font-bold">{member.role}</span>
                            <span className="text-[10px] text-neutral-600 font-black uppercase">{member.department}</span>
                          </div>
                        </td>
                        <td className="px-8 py-6">
                          <StatusBadge status={member.status} />
                        </td>
                        <td className="px-8 py-6 text-right">
                          <div className="flex justify-end gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={() => setEditingMember(member)}
                              className="p-2.5 text-neutral-500 hover:text-white bg-neutral-900 border border-neutral-800 rounded-lg transition-all shadow-inner"
                            >
                              <Edit size={16} />
                            </button>
                            <button
                              onClick={() => setDeletingMember(member)}
                              className="p-2.5 text-neutral-500 hover:text-red-400 bg-neutral-900 border border-neutral-800 rounded-lg transition-all shadow-inner"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Member Form Modal (Add/Edit) */}
      {(isAddModalOpen || editingMember) && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="w-full max-w-lg bg-[#0d0d0d] border border-neutral-800/80 rounded-[2rem] p-10 shadow-2xl space-y-10 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-48 h-48 bg-white/[0.03] blur-3xl rounded-full -mr-24 -mt-24 pointer-events-none" />

            <header className="flex justify-between items-start relative z-10">
              <div className="space-y-1">
                <h3 className="text-2xl font-bold text-white tracking-tight">{editingMember ? 'Update Profile' : 'Onboard Member'}</h3>
                <p className="text-sm text-neutral-500 font-medium">{editingMember ? `Editing ${editingMember.id}` : 'Create a new workspace directory profile.'}</p>
              </div>
              <button
                onClick={() => { setIsAddModalOpen(false); setEditingMember(null); }}
                className="p-2.5 text-neutral-500 hover:text-white bg-neutral-900/50 border border-neutral-800 rounded-xl transition-all"
              >
                <X size={18} />
              </button>
            </header>

            <form onSubmit={handleSaveMember} className="space-y-8 relative z-10">
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-[0.1em]">First Name</label>
                    <input
                      required
                      type="text"
                      value={memberForm.first_name}
                      onChange={e => setMemberForm({ ...memberForm, first_name: e.target.value })}
                      placeholder="e.g. Shaden"
                      className="w-full bg-black border border-neutral-800 text-white rounded-xl px-4 py-4 focus:outline-none focus:border-neutral-600 transition-all hover:bg-neutral-900/10 placeholder:text-neutral-700 font-medium"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-[0.1em]">Last Name</label>
                    <input
                      required
                      type="text"
                      value={memberForm.last_name}
                      onChange={e => setMemberForm({ ...memberForm, last_name: e.target.value })}
                      placeholder="e.g. Smith"
                      className="w-full bg-black border border-neutral-800 text-white rounded-xl px-4 py-4 focus:outline-none focus:border-neutral-600 transition-all hover:bg-neutral-900/10 placeholder:text-neutral-700 font-medium"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-[0.1em]">Work Email Address</label>
                  <input
                    required
                    type="email"
                    value={memberForm.email}
                    onChange={e => setMemberForm({ ...memberForm, email: e.target.value })}
                    placeholder="name@dayflow.io"
                    className="w-full bg-black border border-neutral-800 text-white rounded-xl px-4 py-4 focus:outline-none focus:border-neutral-600 transition-all hover:bg-neutral-900/10 placeholder:text-neutral-700 font-medium"
                    // Disable email edit for existing users (auth restriction usually)
                    disabled={!!editingMember}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-[0.1em]">Job Position</label>
                    <input
                      required
                      type="text"
                      value={memberForm.role}
                      onChange={e => setMemberForm({ ...memberForm, role: e.target.value })}
                      placeholder="e.g. Software Lead"
                      className="w-full bg-black border border-neutral-800 text-white rounded-xl px-4 py-4 focus:outline-none focus:border-neutral-600 transition-all hover:bg-neutral-900/10 placeholder:text-neutral-700 font-medium"
                    />
                  </div>
                  <CustomDropdown
                    label="Department"
                    value={memberForm.department}
                    options={DEPARTMENTS}
                    onChange={(val) => setMemberForm({ ...memberForm, department: val })}
                  />
                </div>

                {!editingMember && (
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-[0.1em]">Employee ID</label>
                    <input
                      type="text"
                      value={memberForm.employee_id}
                      onChange={e => setMemberForm({ ...memberForm, employee_id: e.target.value.toUpperCase() })}
                      placeholder="EMP-XXXXX (Optional, auto-generated if empty)"
                      className="w-full bg-black border border-neutral-800 text-white rounded-xl px-4 py-4 focus:outline-none focus:border-neutral-600 transition-all hover:bg-neutral-900/10 placeholder:text-neutral-700 font-medium uppercase"
                    />
                  </div>
                )}
              </div>

              <div className="flex gap-4 pt-6">
                <button
                  type="button"
                  onClick={() => { setIsAddModalOpen(false); setEditingMember(null); }}
                  className="flex-1 py-4 border border-neutral-800 text-neutral-400 rounded-xl text-xs font-bold hover:text-white hover:border-neutral-700 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-4 bg-white hover:bg-neutral-200 text-black rounded-xl text-xs font-black transition-all shadow-xl active:scale-[0.98]"
                >
                  {editingMember ? 'Apply Changes' : 'Confirm Onboarding'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingMember && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm animate-in fade-in duration-300">
          <div className="w-full max-w-md bg-[#0d0d0d] border border-neutral-800 rounded-[2rem] p-10 shadow-2xl space-y-8 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-red-500/5 blur-3xl rounded-full -mr-16 -mt-16 pointer-events-none" />

            <div className="flex flex-col items-center text-center space-y-4">
              <div className="w-16 h-16 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center justify-center text-red-500 shadow-inner">
                <AlertTriangle size={32} />
              </div>
              <div className="space-y-2">
                <h3 className="text-2xl font-bold text-white tracking-tight">Remove Member?</h3>
                <p className="text-sm text-neutral-500 font-medium px-4">
                  Are you sure you want to remove <span className="text-white font-bold">{deletingMember.name}</span> from the directory? This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-3 pt-4">
              <button
                onClick={handleDeleteConfirm}
                className="w-full py-4 bg-red-500 hover:bg-red-600 text-white rounded-xl text-xs font-black transition-all shadow-lg active:scale-[0.98]"
              >
                Delete Permanently
              </button>
              <button
                onClick={() => setDeletingMember(null)}
                className="w-full py-4 bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-white rounded-xl text-xs font-bold transition-all"
              >
                Keep Profile
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const SummaryCard: React.FC<{ label: string, value: string, icon: React.ReactNode }> = ({ label, value, icon }) => (
  <div className="bg-[#0a0a0a] border border-neutral-900 rounded-2xl p-5 flex items-center justify-between group hover:border-neutral-700 transition-all shadow-sm">
    <div className="flex flex-col gap-1">
      <span className="text-[10px] font-black uppercase text-neutral-500 tracking-widest">{label}</span>
      <span className="text-2xl font-bold text-white tracking-tight">{value}</span>
    </div>
    <div className="p-2.5 bg-neutral-900 rounded-lg text-neutral-500 group-hover:text-white transition-colors border border-neutral-800 shadow-inner">
      {icon}
    </div>
  </div>
);

const StatusBadge: React.FC<{ status: TeamMember['status'] }> = ({ status }) => {
  const styles = {
    Active: 'text-emerald-500 bg-emerald-500/5 border-emerald-900/30',
    Remote: 'text-blue-400 bg-blue-500/5 border-blue-900/30',
    'On Leave': 'text-orange-400 bg-orange-500/5 border-orange-900/30',
    Idle: 'text-neutral-500 bg-neutral-500/5 border-neutral-900/30'
  };

  return (
    <span className={`inline-flex items-center gap-1.5 text-[9px] font-black uppercase px-2 py-1 rounded-md border ${styles[status]}`}>
      <div className={`w-1 h-1 rounded-full ${status === 'Active' ? 'bg-emerald-500' : status === 'Remote' ? 'bg-blue-400' : status === 'On Leave' ? 'bg-orange-400' : 'bg-neutral-500'}`} />
      {status}
    </span>
  );
};

export default Employees;
