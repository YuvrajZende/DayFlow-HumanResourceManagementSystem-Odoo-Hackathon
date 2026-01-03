
import React, { useState } from 'react';
import { 
  User, 
  Shield, 
  Bell, 
  Globe, 
  Building, 
  Eye, 
  Palette, 
  CreditCard, 
  LogOut, 
  ChevronRight,
  ShieldCheck,
  Check,
  X,
  Smartphone,
  Mail,
  Zap,
  Lock
} from 'lucide-react';
import { UserRole } from '../types';

type SettingsTab = 'general' | 'security' | 'notifications' | 'workspace';

const Settings: React.FC<{ role: UserRole }> = ({ role }) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [isSaved, setIsSaved] = useState(false);
  const [toggles, setToggles] = useState({
    compact: false,
    contrast: true,
    emailNotifs: true,
    twoFactor: false
  });

  const handleSave = () => {
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 2000);
  };

  const toggle = (key: keyof typeof toggles) => {
    setToggles(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const SidebarButton: React.FC<{ id: SettingsTab, icon: React.ReactNode, label: string }> = ({ id, icon, label }) => (
    <button
      onClick={() => setActiveTab(id)}
      className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-300 group ${
        activeTab === id 
          ? 'bg-neutral-900 text-white border border-neutral-800 shadow-sm' 
          : 'text-neutral-500 hover:text-neutral-200 hover:bg-neutral-900/20'
      }`}
    >
      <div className="flex items-center gap-3">
        <div className={`transition-colors ${activeTab === id ? 'text-white' : 'text-neutral-600 group-hover:text-neutral-400'}`}>
          {icon}
        </div>
        <span className="text-sm font-bold">{label}</span>
      </div>
      <ChevronRight size={14} className={`transition-transform duration-300 ${activeTab === id ? 'translate-x-0' : '-translate-x-2 opacity-0 group-hover:opacity-100'}`} />
    </button>
  );

  return (
    <div className="max-w-6xl mx-auto h-full flex flex-col gap-8 animate-in fade-in duration-500">
      <header>
        <h1 className="text-2xl font-black text-white tracking-tighter">System Preferences</h1>
        <p className="text-sm text-neutral-500 font-medium">Configure your personal workspace and security credentials.</p>
      </header>

      <div className="flex flex-col lg:flex-row gap-10 flex-1 min-h-0">
        {/* Left Nav */}
        <aside className="lg:w-64 flex flex-col gap-2">
          <SidebarButton id="general" icon={<User size={18} />} label="General" />
          <SidebarButton id="security" icon={<Shield size={18} />} label="Security" />
          <SidebarButton id="notifications" icon={<Bell size={18} />} label="Notifications" />
          {role === 'Admin' && <SidebarButton id="workspace" icon={<Building size={18} />} label="Workspace" />}
        </aside>

        {/* Content Area */}
        <main className="flex-1 bg-[#0a0a0a] border border-neutral-900 rounded-[2rem] p-8 lg:p-12 overflow-y-auto relative no-scrollbar">
          <div className="max-w-2xl space-y-12">
            
            {activeTab === 'general' && (
              <section className="space-y-10 animate-in fade-in slide-in-from-right-4 duration-500">
                <div className="space-y-4">
                  <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
                    <Palette size={20} className="text-neutral-500" /> Interface Appearance
                  </h3>
                  <div className="space-y-4">
                    <SettingsToggle 
                      label="Compact Mode" 
                      description="Reduce spacing to show more data at once." 
                      active={toggles.compact} 
                      onToggle={() => toggle('compact')}
                    />
                    <SettingsToggle 
                      label="High Contrast" 
                      description="Enhance borders and text clarity." 
                      active={toggles.contrast} 
                      onToggle={() => toggle('contrast')}
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
                    <Globe size={20} className="text-neutral-500" /> Language & Regional
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black uppercase text-neutral-600 tracking-widest">Language</label>
                      <select className="w-full bg-black border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white focus:border-neutral-600 outline-none transition-all appearance-none">
                        <option>English (US)</option>
                        <option>English (UK)</option>
                        <option>Spanish</option>
                        <option>French</option>
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black uppercase text-neutral-600 tracking-widest">Timezone</label>
                      <select className="w-full bg-black border border-neutral-800 rounded-xl px-4 py-3 text-sm text-white focus:border-neutral-600 outline-none transition-all appearance-none">
                        <option>PST (UTC -8)</option>
                        <option>EST (UTC -5)</option>
                        <option>GMT (UTC +0)</option>
                      </select>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {activeTab === 'security' && (
              <section className="space-y-10 animate-in fade-in slide-in-from-right-4 duration-500">
                <div className="space-y-4">
                  <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
                    <Lock size={20} className="text-neutral-500" /> Authentication
                  </h3>
                  <div className="bg-black border border-neutral-900 rounded-2xl p-6 flex items-center justify-between group hover:border-neutral-700 transition-all">
                    <div className="flex items-center gap-4">
                      <div className="p-3 bg-neutral-900 rounded-xl border border-neutral-800 text-neutral-500">
                        <Smartphone size={20} />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">Two-Factor Auth</p>
                        <p className="text-xs text-neutral-500 font-medium">Add an extra layer of protection.</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => toggle('twoFactor')}
                      className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest border transition-all ${
                        toggles.twoFactor 
                          ? 'bg-emerald-500/10 text-emerald-500 border-emerald-900/50' 
                          : 'bg-neutral-900 text-neutral-400 border-neutral-800'
                      }`}
                    >
                      {toggles.twoFactor ? 'Enabled' : 'Enable'}
                    </button>
                  </div>
                </div>

                <div className="space-y-6">
                  <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-neutral-600">Password Management</h4>
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">Current Password</label>
                      <input type="password" placeholder="••••••••" className="w-full bg-black border border-neutral-800 rounded-xl px-4 py-3.5 text-white outline-none focus:border-neutral-600 transition-all" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">New Password</label>
                        <input type="password" placeholder="New" className="w-full bg-black border border-neutral-800 rounded-xl px-4 py-3.5 text-white outline-none focus:border-neutral-600 transition-all" />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">Confirm New</label>
                        <input type="password" placeholder="Verify" className="w-full bg-black border border-neutral-800 rounded-xl px-4 py-3.5 text-white outline-none focus:border-neutral-600 transition-all" />
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {activeTab === 'notifications' && (
              <section className="space-y-10 animate-in fade-in slide-in-from-right-4 duration-500">
                <div className="space-y-4">
                  <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
                    <Mail size={20} className="text-neutral-500" /> Channel Preferences
                  </h3>
                  <div className="space-y-4">
                    <SettingsToggle 
                      label="Email Notifications" 
                      description="Receive payroll and leave updates via email." 
                      active={toggles.emailNotifs} 
                      onToggle={() => toggle('emailNotifs')}
                    />
                    <div className="bg-black border border-neutral-900 rounded-2xl p-6 flex items-center justify-between opacity-50 cursor-not-allowed">
                       <div>
                          <p className="text-sm font-bold text-neutral-300">Push Notifications</p>
                          <p className="text-xs text-neutral-600 font-medium">Browser-based desktop alerts.</p>
                       </div>
                       <span className="text-[9px] font-black uppercase text-neutral-700">Blocked by Browser</span>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {activeTab === 'workspace' && role === 'Admin' && (
              <section className="space-y-10 animate-in fade-in slide-in-from-right-4 duration-500">
                <div className="space-y-6">
                  <h3 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
                    <Building size={20} className="text-neutral-500" /> Organization Branding
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase text-neutral-600 tracking-widest">Display Name</label>
                      <input type="text" defaultValue="Dayflow Inc." className="w-full bg-black border border-neutral-800 rounded-xl px-4 py-3.5 text-white outline-none focus:border-neutral-600 transition-all" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase text-neutral-600 tracking-widest">Workspace Domain</label>
                      <input type="text" defaultValue="dayflow.io" className="w-full bg-black border border-neutral-800 rounded-xl px-4 py-3.5 text-white outline-none focus:border-neutral-600 transition-all font-mono text-xs" />
                    </div>
                  </div>
                </div>

                <div className="p-8 bg-blue-500/5 border border-blue-900/30 rounded-[2rem] flex items-center justify-between">
                  <div className="flex items-center gap-5">
                    <div className="p-4 bg-blue-500/10 text-blue-400 rounded-2xl">
                      <ShieldCheck size={28} />
                    </div>
                    <div>
                      <p className="text-lg font-bold text-white">Advanced Security</p>
                      <p className="text-sm text-neutral-500 font-medium">SSO and SCIM provisioning available on Enterprise.</p>
                    </div>
                  </div>
                  <button className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black uppercase tracking-widest transition-all shadow-lg active:scale-95">
                    Upgrade
                  </button>
                </div>
              </section>
            )}

            {/* Sticky Save Bar */}
            <div className="pt-10 border-t border-neutral-900 flex justify-between items-center">
              <p className="text-[11px] text-neutral-600 font-medium italic">Changes will be applied immediately across your active sessions.</p>
              <button 
                onClick={handleSave}
                className={`px-10 py-3 rounded-xl text-sm font-black transition-all flex items-center gap-2 shadow-xl ${
                  isSaved 
                    ? 'bg-emerald-500 text-white' 
                    : 'bg-white text-black hover:bg-neutral-200 active:scale-95'
                }`}
              >
                {isSaved ? <><Check size={18} /> Settings Applied</> : 'Update Preferences'}
              </button>
            </div>

          </div>
        </main>
      </div>
    </div>
  );
};

const SettingsToggle: React.FC<{ label: string, description: string, active: boolean, onToggle: () => void }> = ({ label, description, active, onToggle }) => (
  <div className="bg-black border border-neutral-900 rounded-2xl p-6 flex items-center justify-between group hover:border-neutral-700 transition-all">
    <div className="space-y-0.5">
      <p className="text-sm font-bold text-white group-hover:text-neutral-200 transition-colors">{label}</p>
      <p className="text-xs text-neutral-600 font-medium">{description}</p>
    </div>
    <button 
      onClick={onToggle}
      className={`relative w-12 h-6 rounded-full transition-all duration-300 ${active ? 'bg-white' : 'bg-neutral-800'}`}
    >
      <div className={`absolute top-1 w-4 h-4 rounded-full transition-all duration-300 ${active ? 'left-7 bg-black' : 'left-1 bg-neutral-600'}`} />
    </button>
  </div>
);

export default Settings;
