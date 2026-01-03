
import React, { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Users,
  Clock,
  CalendarDays,
  TrendingUp,
  TrendingDown,
  Bell,
  Zap,
  X,
  Check,
  Search,
  Filter,
  ArrowLeft,
  ShieldCheck,
  DollarSign,
  ChevronRight,
  Target,
  FileText,
  Share2,
  Download
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  LineChart,
  Line
} from 'recharts';
import { UserProfile, StatCardProps } from '../types';
import { dashboardApi } from '../services/api';

interface DashboardProps {
  user: UserProfile;
}

type ReportType = 'Weekly Performance' | 'Headcount Analysis' | 'Compliance Audit' | 'Budget Projection' | null;

const StatCard: React.FC<StatCardProps> = ({ label, value, trend, trendType, subtext, description }) => (
  <div className="bg-[#0a0a0a] border border-neutral-900 rounded-2xl p-6 flex flex-col gap-4 hover:border-neutral-700 transition-all shadow-sm cursor-default group">
    <div className="flex items-start justify-between">
      <span className="text-sm font-medium text-neutral-400">{label}</span>
      <div className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${trendType === 'up' ? 'bg-neutral-800 text-neutral-200' : 'bg-neutral-800/50 text-neutral-400'
        }`}>
        {trendType === 'up' ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
        {trend}
      </div>
    </div>
    <div className="flex flex-col">
      <span className="text-3xl font-bold text-white tracking-tight group-hover:scale-[1.02] transition-transform origin-left">{value}</span>
    </div>
    <div className="mt-auto space-y-1">
      <div className="flex items-center gap-2 text-xs font-semibold text-white">
        {subtext}
        <Zap size={12} className="text-neutral-400" />
      </div>
      <p className="text-[10px] text-neutral-500 font-medium">{description}</p>
    </div>
  </div>
);

const Dashboard: React.FC<DashboardProps> = ({ user }) => {
  const isAdmin = user.role === 'Admin';
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d'>('7d');
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<ReportType>(null);
  const [activeReport, setActiveReport] = useState<ReportType>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const data = await dashboardApi.getStats();
        setDashboardData(data);
      } catch (err) {
        console.error("Failed to fetch dashboard stats", err);
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  const chartData = useMemo(() => {
    if (!dashboardData?.chart_data) return [];
    // Currently only backend returns '7d'
    // Fallback to '7d' data for other views or show empty if needed
    return dashboardData.chart_data['7d'] || [];
  }, [dashboardData, timeRange]);

  const handleGenerateReport = () => {
    if (selectedTemplate) {
      setActiveReport(selectedTemplate);
      setIsModalOpen(false);
    }
  };

  const handleExportReport = () => {
    if (!activeReport) return;
    const content = `Dayflow Report: ${activeReport}\nUser: ${user.name}\nDepartment: ${user.department}\nDate: ${new Date().toLocaleDateString()}\n\nGenerated internally from workspace logs.`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeReport.replace(/\s+/g, '_').toLowerCase()}_report.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleShareReport = () => {
    setIsSharing(true);
    setTimeout(() => setIsSharing(false), 2000);
  };

  const renderReportContent = () => {
    switch (activeReport) {
      case 'Weekly Performance':
        return (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard label="Work Efficiency" value="92%" trend="+4%" trendType="up" subtext="Optimal" description="Resource allocation" />
              <StatCard label="Focus Score" value="8.4/10" trend="+0.2" trendType="up" subtext="Steady" description="Deep work average" />
              <StatCard label="Task Velocity" value="48/wk" trend="-2" trendType="down" subtext="Stable" description="Delivery rate" />
            </div>
            <div className="bg-[#0a0a0a] border border-neutral-900 rounded-[2rem] p-8">
              <h3 className="text-lg font-bold text-white mb-6">Productivity Trend</h3>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData}>
                    <CartesianGrid vertical={false} stroke="#171717" strokeDasharray="3 3" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#525252', fontSize: 11 }} />
                    <YAxis hide />
                    <Tooltip contentStyle={{ backgroundColor: '#0a0a0a', border: '1px solid #171717', borderRadius: '12px' }} />
                    <Line type="monotone" dataKey="active" stroke="#ffffff" strokeWidth={3} dot={{ r: 4, fill: '#ffffff' }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        );
      case 'Headcount Analysis':
        return (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="bg-[#0a0a0a] border border-neutral-900 rounded-[2rem] p-8 space-y-6">
                <h3 className="text-lg font-bold text-white">Department Mix</h3>
                <div className="space-y-4">
                  {[
                    { name: 'Engineering', count: 42, color: 'bg-white' },
                    { name: 'Product', count: 18, color: 'bg-neutral-500' },
                    { name: 'Sales', count: 24, color: 'bg-neutral-700' },
                    { name: 'Operations', count: 12, color: 'bg-neutral-800' },
                  ].map(dept => (
                    <div key={dept.name} className="flex flex-col gap-2">
                      <div className="flex justify-between text-xs font-bold text-neutral-400">
                        <span>{dept.name}</span>
                        <span>{dept.count}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-neutral-900 rounded-full overflow-hidden">
                        <div className={`h-full ${dept.color}`} style={{ width: `${dept.count}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="bg-[#0a0a0a] border border-neutral-900 rounded-[2rem] p-8 flex flex-col justify-center text-center space-y-4">
                <div className="w-24 h-24 bg-neutral-900 rounded-full border border-neutral-800 flex items-center justify-center mx-auto text-white">
                  <TrendingUp size={40} />
                </div>
                <h4 className="text-2xl font-bold text-white tracking-tight">Hiring Velocity</h4>
                <p className="text-sm text-neutral-500 max-w-xs mx-auto">You've filled 12 positions this month, 20% faster than Q2 averages.</p>
                <button className="text-xs font-black uppercase text-white hover:underline mt-4 tracking-widest">View Openings</button>
              </div>
            </div>
          </div>
        );
      case 'Compliance Audit':
        return (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-500">
            {[
              { item: 'Internal Policy Review', status: 'Verified', date: 'Aug 24', icon: <Check size={14} /> },
              { item: 'State Tax Filings', status: 'Verified', date: 'Aug 20', icon: <Check size={14} /> },
              { item: 'Safety Certification', status: 'Pending', date: 'Due Sep 01', icon: <Clock size={14} /> },
              { item: 'Employee Handbook Update', status: 'Verified', date: 'Jul 15', icon: <Check size={14} /> },
              { item: 'GDPR Data Audit', status: 'In Process', date: 'Expected Sep 10', icon: <Zap size={14} /> },
            ].map((audit, i) => (
              <div key={i} className="bg-[#0a0a0a] border border-neutral-900 rounded-2xl p-6 flex items-center justify-between group hover:border-neutral-700 transition-all">
                <div className="flex items-center gap-4">
                  <div className={`p-2.5 rounded-xl border ${audit.status === 'Verified' ? 'bg-emerald-500/10 border-emerald-900/50 text-emerald-500' : 'bg-neutral-900 border-neutral-800 text-neutral-500'}`}>
                    <ShieldCheck size={18} />
                  </div>
                  <div>
                    <p className="font-bold text-white">{audit.item}</p>
                    <p className="text-[10px] text-neutral-500 font-bold uppercase tracking-widest">{audit.date}</p>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-widest border ${audit.status === 'Verified' ? 'text-emerald-500 border-emerald-900/50 bg-emerald-500/5' : 'text-neutral-500 border-neutral-800 bg-black'}`}>
                  {audit.status}
                </span>
              </div>
            ))}
          </div>
        );
      case 'Budget Projection':
        return (
          <div className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
            <div className="bg-[#0a0a0a] border border-neutral-900 rounded-[2rem] p-10 flex flex-col md:flex-row items-center gap-10">
              <div className="space-y-2 text-center md:text-left">
                <p className="text-[10px] font-black uppercase text-neutral-500 tracking-[0.2em]">Remaining Budget</p>
                <h3 className="text-5xl font-black text-white tracking-tighter">$142,500</h3>
                <p className="text-sm text-neutral-500 font-medium">Q3 Operational Funds Available</p>
              </div>
              <div className="flex-1 w-full h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={[
                    { name: 'Personnel', spent: 80, budget: 100 },
                    { name: 'Hardware', spent: 45, budget: 100 },
                    { name: 'Marketing', spent: 65, budget: 100 },
                    { name: 'Tools', spent: 30, budget: 100 },
                  ]}>
                    <Bar dataKey="spent" fill="#ffffff" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-6 bg-black border border-neutral-900 rounded-2xl flex items-center justify-between">
                <span className="text-sm font-bold text-neutral-400">Monthly Burn Rate</span>
                <span className="text-lg font-black text-white">$45k</span>
              </div>
              <div className="p-6 bg-black border border-neutral-900 rounded-2xl flex items-center justify-between">
                <span className="text-sm font-bold text-neutral-400">Projected Runaway</span>
                <span className="text-lg font-black text-white">14.2 Mo</span>
              </div>
            </div>
          </div>
        );
      default:
        return null;
    }
  };

  if (activeReport) {
    return (
      <div className="space-y-10 animate-in fade-in duration-500">
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-1">
            <button
              onClick={() => setActiveReport(null)}
              className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-neutral-600 hover:text-white transition-colors mb-4 group"
            >
              <ArrowLeft size={14} className="group-hover:-translate-x-1 transition-transform" />
              Back to Overview
            </button>
            <h1 className="text-3xl font-black text-white tracking-tighter">{activeReport}</h1>
            <p className="text-sm text-neutral-500 font-medium">Generated for {user.department} • {new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleExportReport}
              className="px-6 py-3 bg-neutral-900 border border-neutral-800 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-neutral-800 transition-all flex items-center gap-2 shadow-sm"
            >
              <Download size={14} /> Export Document
            </button>
            <button
              onClick={handleShareReport}
              className={`px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 shadow-xl ${isSharing ? 'bg-emerald-500 text-white border-emerald-400' : 'bg-white text-black hover:bg-neutral-200'
                }`}
            >
              {isSharing ? (
                <><Check size={14} /> Copied!</>
              ) : (
                <><Share2 size={14} /> Share Link</>
              )}
            </button>
          </div>
        </header>
        {renderReportContent()}
      </div>
    );
  }

  return (
    <div className="space-y-10 animate-in fade-in duration-500 relative">
      {/* Page Header */}
      <header className="flex justify-between items-center relative z-20">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">System Dashboard</h1>
          <p className="text-sm text-neutral-500 font-medium mt-1">Status overview for {user.department}.</p>
        </div>
        <div className="flex items-center gap-3 relative">
          {/* Notification Button & Dropdown */}
          <div className="relative">
            <button
              onClick={() => setIsNotifOpen(!isNotifOpen)}
              className={`p-2.5 border rounded-xl transition-all relative ${isNotifOpen ? 'bg-neutral-800 border-neutral-700 text-white' : 'bg-[#0a0a0a] border-neutral-900 text-neutral-400 hover:text-white'
                }`}
            >
              <Bell size={20} />
              <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-white rounded-full border-2 border-black" />
            </button>

            {isNotifOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setIsNotifOpen(false)} />
                <div className="absolute right-0 mt-3 w-80 bg-[#0d0d0d] border border-neutral-800 rounded-2xl shadow-2xl p-4 z-20 animate-in slide-in-from-top-2 duration-200">
                  <div className="flex items-center justify-between mb-4 px-2">
                    <span className="text-xs font-black uppercase tracking-widest text-neutral-500">Notifications</span>
                    <button onClick={() => setIsNotifOpen(false)} className="text-neutral-600 hover:text-white"><X size={14} /></button>
                  </div>
                  <div className="space-y-2">
                    {[
                      { id: 1, title: 'Check-in Success', desc: 'You signed in at 9:02 AM', time: '2h ago', type: 'success' },
                      { id: 2, title: 'Policy Update', desc: 'Remote work guidelines revised', time: '5h ago', type: 'info' },
                      { id: 3, title: 'Payroll Ready', desc: 'July payslips are available', time: '1d ago', type: 'notice' },
                    ].map(n => (
                      <div key={n.id} className="p-3 bg-black border border-neutral-900/50 rounded-xl hover:border-neutral-700 transition-colors cursor-pointer group">
                        <div className="flex justify-between items-start">
                          <p className="text-sm font-bold text-white group-hover:text-blue-400 transition-colors">{n.title}</p>
                          <span className="text-[10px] text-neutral-600 font-bold">{n.time}</span>
                        </div>
                        <p className="text-[11px] text-neutral-500 mt-1">{n.desc}</p>
                      </div>
                    ))}
                  </div>
                  <button className="w-full mt-4 py-2 text-[10px] font-black uppercase tracking-widest text-neutral-400 hover:text-white border-t border-neutral-900 pt-4">Mark all as read</button>
                </div>
              </>
            )}
          </div>

          {isAdmin && (
            <button
              onClick={() => setIsModalOpen(true)}
              className="flex items-center gap-2 bg-white hover:bg-neutral-200 text-black px-5 py-2.5 rounded-xl text-sm font-bold transition-all shadow-sm active:scale-95"
            >
              <Plus size={18} /> New Report
            </button>
          )}
        </div>
      </header>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {isAdmin ? (
          <>
            <StatCard label="Total Headcount" value={dashboardData?.stats?.headcount?.toLocaleString() || "..."} trend="+4%" trendType="up" subtext="Active Employees" description="Total workforce" />
            <StatCard label="Retention Rate" value="98%" trend="+0.5%" trendType="up" subtext="High Stability" description="Calculated YTD" />
            <StatCard label="Pending Leaves" value={dashboardData?.stats?.pending_leaves?.toString() || "0"} trend="Active" trendType="up" subtext="Requests" description="Requires approval" />
            <StatCard label="Payroll Estim." value={`$${(dashboardData?.stats?.monthly_payroll || 0).toLocaleString()}`} trend="Stable" trendType="up" subtext="Monthly" description="Burn rate" />
          </>
        ) : (
          <>
            <StatCard label="Attendance" value={`${dashboardData?.stats?.attendance_rate || 0}%`} trend="" trendType="up" subtext="Last 30 Days" description="Present rate" />
            <StatCard label="Leave Balance" value={`${dashboardData?.stats?.leave_balance || 0}d`} trend="Remaining" trendType="up" subtext="Paid Leave" description="Available balance" />
            <StatCard label="Hours Tracked" value={`${dashboardData?.stats?.hours_tracked || 0}h`} trend="" trendType="up" subtext="Last 30 Days" description="Total hours" />
            <StatCard label="Next Payout" value={dashboardData?.stats?.next_payout ? new Date(dashboardData.stats.next_payout).toLocaleDateString() : 'N/A'} trend="Upcoming" trendType="up" subtext="Salary" description="End of month" />
          </>
        )}
      </div>

      {/* Main Content Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Graph Section */}
        <section className="lg:col-span-2 bg-[#0a0a0a] border border-neutral-900 rounded-2xl p-8 space-y-6 flex flex-col">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-lg font-bold text-white">Employee Activity</h2>
              <p className="text-sm text-neutral-500">Live attendance metrics across departments</p>
            </div>
            <div className="flex gap-1 p-1 bg-black border border-neutral-900 rounded-lg">
              {(['7d', '30d', '90d'] as const).map(t => (
                <button
                  key={t}
                  onClick={() => setTimeRange(t)}
                  className={`px-3 py-1 text-[10px] font-bold rounded-md transition-all ${timeRange === t ? 'bg-neutral-800 text-white border border-neutral-700' : 'text-neutral-500 hover:text-neutral-300'
                    }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[300px] w-full mt-4 flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorVal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ffffff" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#ffffff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#171717" strokeDasharray="3 3" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#525252', fontSize: 11 }} dy={10} />
                <YAxis hide />
                <Tooltip
                  cursor={{ stroke: '#262626', strokeWidth: 1 }}
                  contentStyle={{ backgroundColor: '#0a0a0a', border: '1px solid #171717', borderRadius: '12px', fontSize: '11px', boxShadow: '0 10px 30px -10px rgba(0,0,0,0.5)' }}
                  itemStyle={{ color: '#fff', fontWeight: 'bold' }}
                />
                <Area
                  type="monotone"
                  dataKey="active"
                  stroke="#ffffff"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#colorVal)"
                  animationDuration={1000}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Logs Section */}
        <section className="bg-[#0a0a0a] border border-neutral-900 rounded-2xl p-8 space-y-6 overflow-hidden flex flex-col">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Recent Log</h2>
            <button className="text-[10px] font-black uppercase text-neutral-600 hover:text-white transition-colors">Clear</button>
          </div>
          <div className="space-y-4 flex-1 overflow-y-auto no-scrollbar">
            {dashboardData?.logs?.map((item: any, i: number) => (
              <div key={i} className="flex items-center justify-between pb-4 border-b border-neutral-900/50 last:border-0 last:pb-0 group cursor-default">
                <div>
                  <p className="text-sm font-bold text-neutral-200 group-hover:text-white transition-colors">{item.t}</p>
                  <p className="text-[10px] text-neutral-500 font-medium">{new Date(item.d).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</p>
                </div>
                <div className={`text-[9px] font-black uppercase tracking-tighter px-2.5 py-1 rounded-md border transition-all ${item.status === 'Success' ? 'bg-emerald-500/10 text-emerald-500 border-emerald-900/50' : 'bg-neutral-800 text-neutral-400 border-neutral-700/50'
                  }`}>
                  {item.status}
                </div>
              </div>
            )) || <p className="text-neutral-500 text-sm">No recent activity</p>}
          </div>
        </section>
      </div>

      {/* New Report Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 backdrop-blur-sm bg-black/40 animate-in fade-in duration-300">
          <div className="w-full max-w-lg bg-[#0d0d0d] border border-neutral-800 rounded-[2.5rem] p-10 shadow-2xl space-y-10 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-48 h-48 bg-white/[0.03] blur-3xl rounded-full -mr-24 -mt-24 pointer-events-none" />

            <header className="flex justify-between items-start">
              <div className="space-y-1">
                <h3 className="text-2xl font-bold text-white tracking-tight">Create New Report</h3>
                <p className="text-sm text-neutral-500 font-medium">Select a template to begin documentation.</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="p-2.5 text-neutral-500 hover:text-white bg-neutral-900 border border-neutral-800 rounded-xl transition-all">
                <X size={20} />
              </button>
            </header>

            <div className="grid grid-cols-2 gap-4">
              {[
                { label: 'Weekly Performance', icon: <TrendingUp size={20} /> },
                { label: 'Headcount Analysis', icon: <Users size={20} /> },
                { label: 'Compliance Audit', icon: <Check size={20} /> },
                { label: 'Budget Projection', icon: <Filter size={20} /> },
              ].map(opt => (
                <button
                  key={opt.label}
                  onClick={() => setSelectedTemplate(opt.label as ReportType)}
                  className={`flex flex-col gap-4 p-6 border rounded-[1.5rem] transition-all text-left group relative overflow-hidden ${selectedTemplate === opt.label
                    ? 'bg-neutral-800 border-neutral-600'
                    : 'bg-black border-neutral-900 hover:border-neutral-700'
                    }`}
                >
                  <div className={`p-3 rounded-xl transition-colors w-fit ${selectedTemplate === opt.label ? 'bg-white text-black' : 'bg-neutral-900 text-neutral-500 group-hover:text-white'}`}>
                    {opt.icon}
                  </div>
                  <span className={`text-sm font-bold transition-colors ${selectedTemplate === opt.label ? 'text-white' : 'text-neutral-400 group-hover:text-white'}`}>{opt.label}</span>
                  {selectedTemplate === opt.label && <div className="absolute top-4 right-4 text-white"><Check size={16} /></div>}
                </button>
              ))}
            </div>

            <div className="flex gap-4 pt-4">
              <button
                onClick={() => setIsModalOpen(false)}
                className="flex-1 py-4 text-xs font-bold text-neutral-500 hover:text-white transition-colors uppercase tracking-widest"
              >
                Cancel
              </button>
              <button
                disabled={!selectedTemplate}
                onClick={handleGenerateReport}
                className="flex-1 py-4 bg-white hover:bg-neutral-200 text-black rounded-xl text-xs font-black transition-all shadow-xl disabled:opacity-50 disabled:cursor-not-allowed uppercase tracking-widest"
              >
                Generate Draft
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
