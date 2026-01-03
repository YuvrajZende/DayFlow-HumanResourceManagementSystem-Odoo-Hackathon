
import React, { useState, useMemo, useEffect } from 'react';
import { MapPin, ArrowRight, ArrowLeft, Filter, Search, Calendar, Download, X, Clock, AlertCircle, FileText, User } from 'lucide-react';
import { UserRole, AttendanceRecord } from '../types';
import { attendanceApi } from '../services/api';

const Attendance: React.FC<{ role: UserRole }> = ({ role }) => {
  const isAdmin = role === 'Admin';

  // States
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkedIn, setCheckedIn] = useState(false);
  const [startTime, setStartTime] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));

  // UI States
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Present' | 'Absent' | 'Half-day'>('All');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [selectedAudit, setSelectedAudit] = useState<AttendanceRecord | null>(null);

  // Fetch Data
  useEffect(() => {
    const fetchAttendance = async () => {
      try {
        setLoading(true);
        // If Admin, list all. If Employee, get my attendance.
        // NOTE: dashboardApi or specific endpoints return different structures.
        // api.ts attendanceApi.list returns PaginatedResponse
        // attendanceApi.getMyAttendance returns AttendanceRecord[]

        // We will normalize to UI AttendanceRecord
        let apiRecords: any[] = [];
        if (isAdmin) {
          // Backend returns plain array, not { items: [] }
          const res = await attendanceApi.list(1, 100);
          apiRecords = Array.isArray(res) ? res : (res.items || []);
        } else {
          // Backend /my returns { attendances: [], ... }
          const res = await attendanceApi.getMyAttendance() as any;
          apiRecords = Array.isArray(res) ? res : (res.attendances || []);
        }

        // Transform to UI format
        const mapped: AttendanceRecord[] = apiRecords.map((r: any) => ({
          id: String(r.id),
          employeeName: r.employee ? `${r.employee.first_name} ${r.employee.last_name}` : 'Unknown', // Admin list assumes employee expansion. 
          // If getMyAttendance doesn't return employee info, use "Me" or infer from logged in user? 
          // "getMyAttendance" backend returns list of Attendance. Does it include employee? No.
          // We'll fix name below.
          date: new Date(r.date).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
          checkIn: r.check_in_time ? r.check_in_time.substring(0, 5) : '-',
          checkOut: r.check_out_time ? r.check_out_time.substring(0, 5) : '-',
          status: (r.status.charAt(0).toUpperCase() + r.status.slice(1)) as any
        }));

        setRecords(mapped);

        // Check if checked in today (for employee)
        if (!isAdmin) {
          const today = new Date().toISOString().split('T')[0];
          const todayRecord = apiRecords.find((r: any) => r.date === today);
          if (todayRecord && todayRecord.check_in_time && !todayRecord.check_out_time) {
            setCheckedIn(true);
            setStartTime(todayRecord.check_in_time.substring(0, 5));
          }
        }

      } catch (err) {
        console.error("Failed to fetch attendance", err);
      } finally {
        setLoading(false);
      }
    };

    fetchAttendance();
  }, [isAdmin]);

  // Timer effect
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 10000);
    return () => clearInterval(timer);
  }, []);

  // Handlers
  const handleToggleShift = async () => {
    try {
      if (!checkedIn) {
        // Check In
        await attendanceApi.checkIn();
        setCheckedIn(true);
        setStartTime(currentTime);
        // Refresh list
        const res = await attendanceApi.getMyAttendance() as any;
        const attendanceList = res.attendances || (Array.isArray(res) ? res : []);
        const mapped: AttendanceRecord[] = attendanceList.map((r: any) => ({
          id: String(r.id),
          employeeName: 'Me',
          date: new Date(r.date).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
          checkIn: r.check_in_time ? r.check_in_time.substring(0, 5) : '-',
          checkOut: r.check_out_time ? r.check_out_time.substring(0, 5) : '-',
          status: (r.status.charAt(0).toUpperCase() + r.status.slice(1)) as any
        }));
        setRecords(mapped);
      } else {
        // Check Out
        await attendanceApi.checkOut();
        setCheckedIn(false);
        setStartTime(null);
        // Refresh
        const res = await attendanceApi.getMyAttendance() as any;
        const attendanceList = res.attendances || (Array.isArray(res) ? res : []);
        const mapped: AttendanceRecord[] = attendanceList.map((r: any) => ({
          id: String(r.id),
          employeeName: 'Me',
          date: new Date(r.date).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
          checkIn: r.check_in_time ? r.check_in_time.substring(0, 5) : '-',
          checkOut: r.check_out_time ? r.check_out_time.substring(0, 5) : '-',
          status: (r.status.charAt(0).toUpperCase() + r.status.slice(1)) as any
        }));
        setRecords(mapped);
      }
    } catch (err: any) {
      console.error("Failed to toggle shift", err);
      // Check if it's "already checked in" error
      const errorMsg = err?.message || err?.detail || '';
      if (errorMsg.toLowerCase().includes('already checked in')) {
        // User is already checked in - update UI state
        setCheckedIn(true);
        alert("You have already checked in today. Use 'End Shift' to check out.");
      } else if (errorMsg.toLowerCase().includes('no check-in')) {
        setCheckedIn(false);
        alert("You haven't checked in yet today.");
      } else {
        alert("Failed to update attendance. Please try again.");
      }
    }
  };

  const handleExport = () => {
    const headers = ['Employee', 'Date', 'Check In', 'Check Out', 'Status'];
    const rows = records.map(r => [r.employeeName, r.date, r.checkIn, r.checkOut, r.status].join(','));
    const csvContent = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `attendance_report_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleAudit = (record: AttendanceRecord) => {
    setSelectedAudit(record);
    setIsAuditModalOpen(true);
  };

  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      const matchesSearch =
        r.date.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.status.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (r.employeeName && r.employeeName.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchesStatus = statusFilter === 'All' || r.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [records, searchTerm, statusFilter]);

  if (loading && records.length === 0) {
    return <div className="text-white text-center py-20">Loading attendance data...</div>;
  }

  return (
    <div className="space-y-10 animate-in fade-in duration-700 max-w-7xl mx-auto pb-20">
      <header className="flex flex-col md:flex-row justify-between items-center gap-6">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Time Tracking</h1>
          <p className="text-sm text-neutral-500 font-medium mt-1">Manage shifts and attendance logs for your workspace.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className={`relative flex items-center transition-all duration-300 ${isSearchOpen ? 'w-64' : 'w-10'}`}>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search employee or date..."
              className={`bg-[#0a0a0a] border border-neutral-900 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-neutral-700 transition-all w-full ${isSearchOpen ? 'opacity-100 pl-10' : 'opacity-0 pointer-events-none'}`}
            />
            <button
              onClick={() => setIsSearchOpen(!isSearchOpen)}
              className={`absolute left-0 p-2.5 bg-[#0a0a0a] border border-neutral-900 text-neutral-400 rounded-xl hover:text-white transition-all flex items-center justify-center ${isSearchOpen ? 'border-transparent' : ''}`}
            >
              <Search size={18} />
            </button>
          </div>

          <button
            onClick={handleExport}
            className="flex items-center gap-2 bg-[#0a0a0a] border border-neutral-900 text-neutral-400 px-5 py-2.5 rounded-xl text-sm font-bold hover:text-white transition-all active:scale-95 group"
          >
            <Download size={18} className="group-hover:translate-y-0.5 transition-transform" /> Export CSV
          </button>
        </div>
      </header>

      {!isAdmin && (
        <div className="bg-[#0a0a0a] border border-neutral-900 rounded-2xl p-10 flex flex-col lg:flex-row items-center justify-between gap-10 shadow-sm overflow-hidden relative group">
          <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 blur-[120px] rounded-full -mr-48 -mt-48 pointer-events-none group-hover:bg-white/10 transition-all duration-700" />

          <div className="flex flex-col md:flex-row items-center gap-8 relative z-10">
            <div className={`w-32 h-32 rounded-2xl flex items-center justify-center transition-all duration-700 relative ${checkedIn ? 'bg-white text-black shadow-[0_0_50px_rgba(255,255,255,0.15)] rotate-3' : 'bg-neutral-900 text-neutral-600 border border-neutral-800'}`}>
              <MapPin size={48} className={checkedIn ? 'animate-pulse' : ''} />
              {checkedIn && (
                <div className="absolute -top-2 -right-2 w-6 h-6 bg-emerald-500 rounded-full border-4 border-[#0a0a0a] animate-bounce" />
              )}
            </div>
            <div className="space-y-2 text-center md:text-left">
              <h2 className="text-3xl font-bold text-white tracking-tighter">
                {checkedIn ? 'On the Clock' : 'Ready to Start?'}
              </h2>
              <div className="flex flex-col gap-1">
                <p className="text-neutral-500 font-medium flex items-center justify-center md:justify-start gap-2">
                  <Clock size={14} />
                  {checkedIn ? `Session started at ${startTime}` : `Local time: ${currentTime}`}
                </p>
                {checkedIn && (
                  <p className="text-xs text-emerald-500 font-black uppercase tracking-widest bg-emerald-500/10 px-3 py-1 rounded-lg w-fit">
                    Active Session
                  </p>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={handleToggleShift}
            className={`px-10 py-6 rounded-2xl font-black text-xl transition-all active:scale-95 flex items-center gap-4 relative z-10 shadow-xl ${checkedIn
              ? 'bg-neutral-900 text-neutral-400 hover:text-red-400 hover:border-red-900/50 border border-neutral-800'
              : 'bg-white text-black hover:bg-neutral-200 hover:scale-[1.02]'
              }`}
          >
            {checkedIn ? <><ArrowLeft size={24} /> Finish Workday</> : <><ArrowRight size={24} /> Start Shift</>}
          </button>
        </div>
      )}

      {/* Main Table */}
      <div className="bg-[#0a0a0a] border border-neutral-900 rounded-2xl overflow-hidden shadow-sm">
        <div className="px-8 py-6 border-b border-neutral-900 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-4">
            <h3 className="font-bold text-white text-lg">Work Log</h3>
            <span className="text-[10px] font-black uppercase text-neutral-600 bg-neutral-900 px-3 py-1 rounded-full">{filteredRecords.length} Entries</span>
          </div>

          <div className="flex gap-1 p-1 bg-black border border-neutral-900 rounded-lg">
            {(['All', 'Present', 'Absent', 'Half-day'] as const).map(f => (
              <button
                key={f}
                onClick={() => setStatusFilter(f)}
                className={`px-4 py-1.5 rounded-md text-[10px] font-black uppercase tracking-widest transition-all ${statusFilter === f ? 'bg-neutral-800 text-white shadow-sm' : 'text-neutral-500 hover:text-neutral-300'
                  }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-black/40 text-[10px] font-black text-neutral-600 uppercase tracking-[0.2em] border-b border-neutral-900">
                <th className="px-8 py-5">Employee</th>
                <th className="px-8 py-5">Date</th>
                <th className="px-8 py-5">Check In</th>
                <th className="px-8 py-5">Check Out</th>
                <th className="px-8 py-5">Status</th>
                <th className="px-8 py-5 text-right">Activity</th>
              </tr>
            </thead>
            <tbody className="text-sm font-medium">
              {filteredRecords.length > 0 ? filteredRecords.map((record) => (
                <tr key={record.id} className="border-b border-neutral-900/40 hover:bg-neutral-900/10 transition-all group">
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-neutral-900 border border-neutral-800 flex items-center justify-center text-[10px] font-bold text-neutral-400">
                        {record.employeeName ? record.employeeName.charAt(0) : '?'}
                      </div>
                      <span className="text-neutral-200 font-bold group-hover:text-white transition-colors">{record.employeeName || 'Unknown'}</span>
                    </div>
                  </td>
                  <td className="px-8 py-6 text-neutral-400 font-medium">{record.date}</td>
                  <td className="px-8 py-6 text-neutral-500 font-mono">{record.checkIn}</td>
                  <td className="px-8 py-6 text-neutral-500 font-mono">{record.checkOut}</td>
                  <td className="px-8 py-6">
                    <span className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border transition-all ${record.status === 'Present' ? 'bg-emerald-500/10 text-emerald-500 border-emerald-900/50 group-hover:bg-emerald-500/20' :
                      record.status === 'Absent' ? 'bg-red-500/10 text-red-500 border-red-900/50 group-hover:bg-red-500/20' :
                        'bg-neutral-800/50 text-neutral-400 border-neutral-700/50 group-hover:bg-neutral-800'
                      }`}>
                      {record.status}
                    </span>
                  </td>
                  <td className="px-8 py-6 text-right">
                    <button
                      onClick={() => handleAudit(record)}
                      className="text-[10px] font-black text-neutral-600 hover:text-white uppercase tracking-widest transition-all hover:bg-neutral-800 px-3 py-1.5 rounded-lg"
                    >
                      Audit
                    </button>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={6} className="px-10 py-20 text-center">
                    <div className="space-y-3">
                      <div className="w-12 h-12 bg-neutral-900 rounded-full flex items-center justify-center mx-auto text-neutral-700">
                        <Calendar size={20} />
                      </div>
                      <p className="text-neutral-500 font-medium">No records found.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Modal (Needs simplified render with provided selectedAudit) */}
      {isAuditModalOpen && selectedAudit && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 backdrop-blur-md bg-black/60 animate-in fade-in duration-300">
          <div className="w-full max-w-lg bg-[#0d0d0d] border border-neutral-800 rounded-2xl p-10 shadow-2xl space-y-8 relative">
            {/* ... Modal Content ... */}
            <button onClick={() => setIsAuditModalOpen(false)} className="text-white">Close</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Attendance;
