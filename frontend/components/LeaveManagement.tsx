
import React, { useState, useEffect } from 'react';
import { Plus, Check, X, FileText, Calendar as CalendarIcon, Clock, AlertCircle, Info, ChevronRight, MessageSquare, ChevronLeft, LayoutList } from 'lucide-react';
import { UserRole, LeaveRequest } from '../types';
import { leaveApi } from '../services/api';

const LeaveManagement: React.FC<{ role: UserRole }> = ({ role }) => {
  const isAdmin = role === 'Admin';
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [selectedLeave, setSelectedLeave] = useState<LeaveRequest | null>(null);
  const [currentMonth, setCurrentMonth] = useState(new Date());

  // Form State
  const [formState, setFormState] = useState({
    type: 'Paid' as 'Paid' | 'Sick' | 'Unpaid',
    startDate: '',
    endDate: '',
    reason: ''
  });

  const fetchLeaves = async () => {
    try {
      setLoading(true);
      let apiRecords: any[] = [];
      if (isAdmin) {
        // Backend returns { requests: [], total, pending } not { items: [] }
        const res = await leaveApi.list(1, 100) as any;
        apiRecords = res.requests || res.items || (Array.isArray(res) ? res : []);
      } else {
        // Same structure for /my endpoint
        const res = await leaveApi.getMyLeaves() as any;
        apiRecords = res.requests || (Array.isArray(res) ? res : []);
      }

      const mapped: LeaveRequest[] = apiRecords.map((r: any) => ({
        id: String(r.id),
        employeeName: r.employee ? `${r.employee.first_name} ${r.employee.last_name}` : 'Unknown',
        type: (r.leave_type.charAt(0).toUpperCase() + r.leave_type.slice(1)) as any,
        startDate: r.start_date,
        endDate: r.end_date,
        status: (r.status.charAt(0).toUpperCase() + r.status.slice(1)) as any,
        reason: r.remarks || 'No remarks provided.'
      }));
      setLeaves(mapped);
    } catch (err) {
      console.error("Failed to fetch leaves", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeaves();
  }, [isAdmin]);

  const handleStatusChange = async (id: string, newStatus: 'Approved' | 'Rejected') => {
    try {
      let rejection_reason: string | undefined;

      // Prompt for rejection reason if rejecting
      if (newStatus === 'Rejected') {
        rejection_reason = prompt('Please provide a reason for rejection:') || undefined;
        if (!rejection_reason) {
          alert('Rejection reason is required.');
          return;
        }
      }

      await leaveApi.updateStatus(id, {
        status: newStatus.toLowerCase() as 'approved' | 'rejected',
        rejection_reason
      });

      // Update local state
      setLeaves(leaves.map(l => l.id === id ? { ...l, status: newStatus } : l));
      if (selectedLeave?.id === id) {
        setSelectedLeave(prev => prev ? { ...prev, status: newStatus } : null);
      }
    } catch (err) {
      console.error("Failed to update status", err);
      alert("Failed to update status.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate required fields
    if (!formState.startDate || !formState.endDate) {
      alert('Please select both start and end dates.');
      return;
    }

    // Validate date order
    if (new Date(formState.endDate) < new Date(formState.startDate)) {
      alert('End date cannot be before start date.');
      return;
    }

    if (!formState.reason.trim()) {
      alert('Please provide a reason for your leave request.');
      return;
    }

    try {
      // api.ts create expects { leave_type, start_date, end_date, reason? }
      await leaveApi.create({
        leave_type: formState.type.toLowerCase(),
        start_date: formState.startDate,
        end_date: formState.endDate,
        reason: formState.reason
      });

      setShowForm(false);
      setFormState({ type: 'Paid', startDate: '', endDate: '', reason: '' });
      fetchLeaves(); // Refresh
    } catch (err) {
      console.error("Failed to create leave request", err);
      alert("Failed to create request.");
    }
  };

  // Calendar Helpers
  const daysInMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  const startDayOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1).getDay();

  const isDateOnLeave = (day: number) => {
    return leaves.find(l => {
      const start = new Date(l.startDate);
      const end = new Date(l.endDate);
      const current = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
      return current >= start && current <= end;
    });
  };

  if (loading && leaves.length === 0) {
    return <div className="text-white text-center py-20">Loading leave requests...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto space-y-10 animate-in fade-in duration-500 pb-20">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Time Off</h1>
          <p className="text-sm text-neutral-500 font-medium">Apply for and manage leave requests.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex bg-[#0a0a0a] border border-neutral-900 rounded-xl p-1">
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-lg transition-all ${viewMode === 'list' ? 'bg-neutral-800 text-white' : 'text-neutral-500 hover:text-neutral-300'}`}
            >
              <LayoutList size={18} />
            </button>
            <button
              onClick={() => setViewMode('calendar')}
              className={`p-2 rounded-lg transition-all ${viewMode === 'calendar' ? 'bg-neutral-800 text-white' : 'text-neutral-500 hover:text-neutral-300'}`}
            >
              <CalendarIcon size={18} />
            </button>
          </div>
          {!isAdmin && (
            <button
              onClick={() => setShowForm(!showForm)}
              className="flex items-center gap-2 bg-white text-black px-6 py-2.5 rounded-xl text-sm font-bold transition-all shadow-sm hover:bg-neutral-200 active:scale-95"
            >
              {showForm ? <X size={18} /> : <Plus size={18} />}
              {showForm ? 'Cancel Request' : 'Request Leave'}
            </button>
          )}
        </div>
      </header>

      {showForm && (
        <section className="bg-[#0a0a0a] border border-neutral-800 rounded-[2.5rem] p-10 animate-in slide-in-from-top-4 duration-500 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/[0.02] blur-3xl rounded-full -mr-32 -mt-32 pointer-events-none" />
          <div className="space-y-1 mb-10 relative z-10">
            <h3 className="text-xl font-bold text-white">Create Request</h3>
            <p className="text-sm text-neutral-500 font-medium">Please provide details for your absence.</p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-8 relative z-10">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-neutral-500 uppercase tracking-widest">Leave Type</label>
                <select
                  value={formState.type}
                  onChange={e => setFormState({ ...formState, type: e.target.value as any })}
                  className="w-full bg-black border border-neutral-800 rounded-xl px-4 py-4 text-sm text-white focus:border-neutral-600 outline-none transition-colors appearance-none"
                >
                  <option value="Paid">Paid Leave</option>
                  <option value="Sick">Sick Leave</option>
                  <option value="Unpaid">Unpaid Leave</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-neutral-500 uppercase tracking-widest">Start Date</label>
                <input
                  type="date"
                  value={formState.startDate}
                  onChange={e => setFormState({ ...formState, startDate: e.target.value })}
                  className="w-full bg-black border border-neutral-800 rounded-xl px-4 py-3.5 text-sm text-white focus:border-neutral-600 outline-none"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-neutral-500 uppercase tracking-widest">End Date</label>
                <input
                  type="date"
                  value={formState.endDate}
                  onChange={e => setFormState({ ...formState, endDate: e.target.value })}
                  className="w-full bg-black border border-neutral-800 rounded-xl px-4 py-3.5 text-sm text-white focus:border-neutral-600 outline-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] font-black text-neutral-500 uppercase tracking-widest flex items-center gap-2">
                <MessageSquare size={12} /> Message to Admin
              </label>
              <textarea
                required
                value={formState.reason}
                onChange={e => setFormState({ ...formState, reason: e.target.value })}
                placeholder="Explain the reason for your leave request..."
                rows={4}
                className="w-full bg-black border border-neutral-800 rounded-xl px-4 py-4 text-sm text-white focus:border-neutral-600 outline-none transition-colors resize-none placeholder:text-neutral-700"
              />
            </div>

            <div className="flex justify-end pt-4">
              <button type="submit" className="px-10 py-4 bg-white text-black font-black rounded-xl hover:bg-neutral-200 transition-all shadow-xl active:scale-95 text-xs uppercase tracking-widest">
                Submit Request
              </button>
            </div>
          </form>
        </section>
      )}

      {viewMode === 'list' && (
        <div className="grid grid-cols-1 gap-4 animate-in fade-in duration-500">
          <h3 className="text-[10px] font-black text-neutral-600 uppercase tracking-[0.2em] px-1">{isAdmin ? 'Incoming Applications' : 'Your History'}</h3>

          {leaves.map((leave) => (
            <div key={leave.id} className="bg-[#0a0a0a] border border-neutral-900 rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-6 hover:border-neutral-700 transition-all group shadow-sm">
              <div className="flex items-center gap-6 flex-1 w-full">
                <div className="p-4 bg-neutral-900 rounded-xl text-neutral-500 group-hover:text-white transition-colors border border-neutral-800">
                  <FileText size={24} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3">
                    <h4 className="text-lg font-bold text-white truncate">{leave.type} Leave</h4>
                    <span className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase border transition-all ${leave.status === 'Pending' ? 'text-blue-400 border-blue-900/50 bg-blue-500/5' :
                      leave.status === 'Approved' ? 'text-emerald-400 border-emerald-900/50 bg-emerald-500/5' :
                        'text-red-400 border-red-900/50 bg-red-500/5'
                      }`}>{leave.status}</span>
                  </div>
                  <div className="flex items-center gap-4 mt-1 text-[11px] font-medium text-neutral-500">
                    <span className="flex items-center gap-1"><CalendarIcon size={12} /> {leave.startDate} to {leave.endDate}</span>
                    <span className="flex items-center gap-1"><Info size={12} /> {leave.employeeName}</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-2 w-full sm:w-auto">
                {isAdmin && leave.status === 'Pending' ? (
                  <>
                    <button
                      onClick={() => handleStatusChange(leave.id, 'Approved')}
                      className="flex-1 sm:flex-none p-3 bg-emerald-500/10 text-emerald-500 rounded-xl border border-emerald-900/30 hover:bg-emerald-500/20 transition-all active:scale-90"
                      title="Approve"
                    >
                      <Check size={20} />
                    </button>
                    <button
                      onClick={() => handleStatusChange(leave.id, 'Rejected')}
                      className="flex-1 sm:flex-none p-3 bg-red-500/10 text-red-500 rounded-xl border border-red-900/30 hover:bg-red-500/20 transition-all active:scale-90"
                      title="Reject"
                    >
                      <X size={20} />
                    </button>
                  </>
                ) : null}
                <button
                  onClick={() => setSelectedLeave(leave)}
                  className="flex-1 sm:flex-none px-6 py-2.5 bg-neutral-900 text-neutral-400 rounded-xl text-xs font-bold hover:text-white hover:bg-neutral-800 transition-all flex items-center justify-center gap-2"
                >
                  View App <ChevronRight size={14} />
                </button>
              </div>
            </div>
          ))}
          {leaves.length === 0 && (
            <div className="text-center py-10 text-neutral-500">No leave requests found.</div>
          )}
        </div>
      )}

      {viewMode === 'calendar' && (
        <div className="bg-[#0a0a0a] border border-neutral-900 rounded-[2rem] p-8 space-y-8 animate-in fade-in zoom-in-95 duration-500 shadow-2xl">
          <div className="flex justify-between items-center px-4">
            <h3 className="text-xl font-bold text-white tracking-tight">
              {currentMonth.toLocaleString('default', { month: 'long', year: 'numeric' })}
            </h3>
            <div className="flex gap-2">
              <button
                onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1))}
                className="p-2 bg-neutral-900 border border-neutral-800 rounded-lg text-neutral-500 hover:text-white transition-all"
              >
                <ChevronLeft size={20} />
              </button>
              <button
                onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1))}
                className="p-2 bg-neutral-900 border border-neutral-800 rounded-lg text-neutral-500 hover:text-white transition-all"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-px bg-neutral-900/50 rounded-2xl border border-neutral-900 overflow-hidden">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
              <div key={d} className="bg-black py-4 text-center text-[10px] font-black uppercase tracking-widest text-neutral-600 border-b border-neutral-900">
                {d}
              </div>
            ))}
            {Array.from({ length: startDayOfMonth(currentMonth) }).map((_, i) => (
              <div key={`empty-${i}`} className="bg-black/40 h-32 border-b border-r border-neutral-900/50" />
            ))}
            {Array.from({ length: daysInMonth(currentMonth) }).map((_, i) => {
              const day = i + 1;
              const leave = isDateOnLeave(day);
              return (
                <div key={day} className={`bg-black h-32 p-4 border-b border-r border-neutral-900/50 relative group hover:bg-neutral-900/20 transition-colors`}>
                  <span className="text-xs font-bold text-neutral-500 group-hover:text-neutral-300">{day}</span>
                  {leave && (
                    <div
                      onClick={() => setSelectedLeave(leave)}
                      className={`absolute inset-x-2 bottom-4 p-2 rounded-lg cursor-pointer transition-all border ${leave.status === 'Approved'
                        ? 'bg-emerald-500/10 border-emerald-900/50 text-emerald-500'
                        : 'bg-blue-500/10 border-blue-900/50 text-blue-400'
                        }`}
                    >
                      <p className="text-[9px] font-black uppercase tracking-tighter truncate">{leave.employeeName}</p>
                      <p className="text-[8px] font-bold opacity-70 truncate">{leave.type}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {selectedLeave && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 backdrop-blur-sm bg-black/60 animate-in fade-in duration-300">
          <div className="w-full max-w-xl bg-[#0d0d0d] border border-neutral-800 rounded-[2rem] p-10 shadow-2xl space-y-8 relative overflow-hidden">
            <header className="flex justify-between items-start relative z-10">
              <div className="space-y-1">
                <div className="flex items-center gap-3">
                  <h3 className="text-2xl font-bold text-white tracking-tight">Review Application</h3>
                  <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase border ${selectedLeave.status === 'Pending' ? 'text-blue-400 border-blue-900/50' :
                    selectedLeave.status === 'Approved' ? 'text-emerald-400 border-emerald-900/50' : 'text-red-400 border-red-900/50'
                    }`}>{selectedLeave.status}</span>
                </div>
                <p className="text-sm text-neutral-500 font-medium">{selectedLeave.employeeName}'s Absence Plan</p>
              </div>
              <button
                onClick={() => setSelectedLeave(null)}
                className="text-white bg-neutral-800 p-2 rounded"
              >
                <X size={18} />
              </button>
            </header>

            <div className="space-y-6 relative z-10">
              <div className="p-4 bg-neutral-900/30 rounded text-neutral-300">
                <p><strong>Reason:</strong> {selectedLeave.reason}</p>
                <p><strong>Dates:</strong> {selectedLeave.startDate} to {selectedLeave.endDate}</p>
              </div>
            </div>

            <div className="flex gap-4 relative z-10 pt-4 border-t border-neutral-900/50">
              {isAdmin && selectedLeave.status === 'Pending' ? (
                <>
                  <button
                    onClick={() => handleStatusChange(selectedLeave.id, 'Rejected')}
                    className="flex-1 py-4 border border-neutral-800 hover:border-red-900/50 hover:text-red-400 text-neutral-500 rounded-xl text-xs font-bold hover:bg-neutral-900 transition-all"
                  >
                    Reject Application
                  </button>
                  <button
                    onClick={() => handleStatusChange(selectedLeave.id, 'Approved')}
                    className="flex-1 py-4 bg-white hover:bg-neutral-200 text-black rounded-xl text-xs font-black transition-all shadow-xl active:scale-95"
                  >
                    Approve
                  </button>
                </>
              ) : (
                <button
                  onClick={() => setSelectedLeave(null)}
                  className="w-full py-4 bg-neutral-800 text-white rounded-xl text-xs font-bold"
                >
                  Close
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LeaveManagement;
