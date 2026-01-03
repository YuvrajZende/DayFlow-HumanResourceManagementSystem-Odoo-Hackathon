
import React, { useState, useRef } from 'react';
import {
  Mail,
  Briefcase,
  Building2,
  Landmark,
  ShieldCheck,
  Edit3,
  FileText,
  User,
  Camera,
  Save,
  X,
  Download,
  Trash2,
  Plus,
  CheckCircle2,
  Clock,
  Eye,
  FileSearch,
  AlertCircle
} from 'lucide-react';
import { UserProfile } from '../types';
import { employeeApi, authApi, authStorage } from '../services/api';

interface ProfileProps {
  user: UserProfile;
}

type ProfileTab = 'overview' | 'career' | 'documents';

const Profile: React.FC<ProfileProps> = ({ user }) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>('overview');
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showTaxModal, setShowTaxModal] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(user.avatar || null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [profileData, setProfileData] = useState({
    name: user.name,
    jobTitle: user.jobTitle,
    department: user.department,
    email: user.email,
    salary: user.salary,
  });

  const [docs, setDocs] = useState([
    { id: 1, name: "Employment Agreement", size: "1.4 MB", date: "Jan 12, 2024" },
    { id: 2, name: "Tax Returns 2024", size: "0.8 MB", date: "Feb 05, 2024" },
    { id: 3, name: "Identity Verification", size: "2.2 MB", date: "Jan 10, 2024" },
    { id: 4, name: "Performance Goals", size: "0.3 MB", date: "Mar 20, 2024" },
  ]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const payload: any = {};

      // Send name updates if changed
      if (profileData.name && profileData.name !== user.name) {
        const nameParts = profileData.name.trim().split(' ');
        payload.first_name = nameParts[0] || '';
        payload.last_name = nameParts.slice(1).join(' ') || '';
      }

      // Send avatar update if changed (only if it's a data URL or different URL)
      if (avatarPreview && avatarPreview !== user.avatar) {
        payload.profile_picture_url = avatarPreview;
      }

      if (Object.keys(payload).length === 0) {
        // Nothing to update
        setIsEditing(false);
        return;
      }

      console.log('Saving profile with payload:', payload);
      await employeeApi.updateMyProfile(payload);

      // Refresh local user data
      const updatedUser = await authApi.me();

      // Update local storage with new user data
      const newName = updatedUser.first_name && updatedUser.last_name
        ? `${updatedUser.first_name} ${updatedUser.last_name}`
        : profileData.name;
      const mappedUser = {
        ...authStorage.getUser(),
        name: newName,
        avatar: updatedUser.profile_picture_url || avatarPreview
      };
      // @ts-ignore
      authStorage.setUser(mappedUser);

      // Update local state
      setProfileData(prev => ({
        ...prev,
        name: newName
      }));

      // Notify App.tsx to refresh user state
      window.dispatchEvent(new Event('profile:updated'));

      alert('Profile updated successfully!');
      setIsEditing(false);
    } catch (error: any) {
      console.error("Failed to save profile:", error);
      const errorMsg = error?.message || error?.detail || 'Unknown error';
      alert(`Failed to save changes: ${errorMsg}`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setProfileData({
      name: user.name,
      jobTitle: user.jobTitle,
      department: user.department,
      email: user.email,
      salary: user.salary,
    });
    setAvatarPreview(user.avatar || null);
    setIsEditing(false);
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUploadDoc = () => {
    const newDoc = {
      id: Date.now(),
      name: `Uploaded_Doc_${docs.length + 1}.pdf`,
      size: `${(Math.random() * 2 + 0.1).toFixed(1)} MB`,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })
    };
    setDocs([newDoc, ...docs]);
  };

  const deleteDoc = (id: number) => {
    setDocs(docs.filter(d => d.id !== id));
  };

  const downloadDoc = (name: string) => {
    alert(`Downloading ${name}...`);
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-700 max-w-5xl mx-auto pb-20">
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="image/*"
        onChange={handleAvatarChange}
      />

      {/* Profile Header */}
      <header className="relative bg-[#0a0a0a] border border-neutral-900 rounded-2xl p-10 overflow-hidden group shadow-sm">
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 blur-[100px] rounded-full -mr-48 -mt-48 transition-all group-hover:bg-white/10 pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-center gap-10">
          <div className="relative group/avatar">
            <div className="w-40 h-40 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-5xl font-bold text-white shadow-sm overflow-hidden transition-all duration-500 group-hover/avatar:border-neutral-700">
              {avatarPreview ? (
                <img src={avatarPreview} className="w-full h-full object-cover" alt="Avatar" />
              ) : (
                <span className="text-neutral-500">{profileData.name.charAt(0)}</span>
              )}
            </div>
            {isEditing && (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="absolute bottom-2 right-2 p-3 bg-white text-black rounded-xl shadow-xl hover:bg-neutral-200 transition-all active:scale-95 z-20"
                title="Change Photo"
              >
                <Camera size={18} />
              </button>
            )}
          </div>

          <div className="flex-1 text-center md:text-left space-y-4">
            <div className="space-y-1">
              {isEditing ? (
                <input
                  value={profileData.name}
                  onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                  className="text-4xl font-bold text-white tracking-tight bg-black border border-neutral-800 rounded-xl px-4 py-1 w-full outline-none focus:border-white transition-all shadow-inner"
                  placeholder="Enter your name"
                />
              ) : (
                <h1 className="text-4xl font-bold text-white tracking-tight">{profileData.name}</h1>
              )}
              <div className="flex flex-wrap justify-center md:justify-start items-center gap-3">
                <span className="bg-neutral-800 text-neutral-300 px-3 py-1 rounded-lg text-[10px] font-black uppercase border border-neutral-700 tracking-widest">{user.role}</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span className="text-neutral-500 text-sm font-medium">ID: {user.id}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            {isEditing ? (
              <>
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="flex items-center justify-center gap-2 bg-white text-black px-6 py-2.5 rounded-xl text-sm font-bold transition-all shadow-sm hover:bg-neutral-200 active:scale-95 disabled:opacity-50"
                >
                  <Save size={18} /> {isSaving ? 'Saving...' : 'Save'}
                </button>
                <button
                  onClick={handleCancel}
                  disabled={isSaving}
                  className="flex items-center justify-center gap-2 bg-neutral-900 text-neutral-400 px-6 py-2.5 rounded-xl text-sm font-bold transition-all border border-neutral-800 hover:text-white"
                >
                  <X size={18} /> Cancel
                </button>
              </>
            ) : (
              <button
                onClick={() => setIsEditing(true)}
                className="flex items-center justify-center gap-2 bg-[#171717] hover:bg-neutral-800 text-white px-8 py-2.5 rounded-xl text-sm font-bold transition-all border border-neutral-800 shadow-sm active:scale-95"
              >
                <Edit3 size={18} /> Edit Profile
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Navigation */}
      <div className="flex gap-1 p-1 bg-[#0a0a0a] border border-neutral-900 rounded-xl w-fit">
        {(['overview', 'career', 'documents'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-6 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === tab
              ? 'bg-neutral-800 text-white shadow-sm border border-neutral-700'
              : 'text-neutral-500 hover:text-neutral-300'
              }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="min-h-[400px]">
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
            <div className="bg-[#0a0a0a] border border-neutral-900 rounded-2xl p-8 space-y-8">
              <div className="flex justify-between items-center">
                <h3 className="text-[10px] font-black text-neutral-500 uppercase tracking-widest">General</h3>
                <User size={16} className="text-neutral-700" />
              </div>
              <div className="space-y-6">
                <EditableItem
                  isEditing={isEditing}
                  icon={<Mail size={18} />}
                  label="Email"
                  value={profileData.email}
                // ReadOnly for now
                // onChange={(val) => setProfileData({...profileData, email: val})}
                />
                <InfoItem icon={<ShieldCheck size={18} />} label="Security" value={user.role} />
                <InfoItem icon={<Clock size={18} />} label="Joined" value="August 2023" />
              </div>
            </div>

            <div className="bg-[#0a0a0a] border border-neutral-900 rounded-2xl p-8 space-y-8">
              <div className="flex justify-between items-center">
                <h3 className="text-[10px] font-black text-neutral-500 uppercase tracking-widest">Financial</h3>
                <Landmark size={16} className="text-neutral-700" />
              </div>
              <div className="space-y-6">
                <EditableItem
                  isEditing={isEditing}
                  icon={<Landmark size={18} />}
                  label="Compensation"
                  value={profileData.salary}
                // ReadOnly
                />
                <InfoItem icon={<CheckCircle2 size={18} />} label="Status" value="Active" />
                <button
                  onClick={() => setShowTaxModal(true)}
                  className="w-full py-3 bg-black border border-neutral-800 rounded-xl text-[10px] font-black uppercase text-neutral-400 hover:text-white transition-all"
                >
                  View Forms
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'career' && (
          <div className="bg-[#0a0a0a] border border-neutral-900 rounded-2xl p-10 space-y-10 animate-in fade-in duration-500">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
              <div className="space-y-8">
                <EditableItem
                  isEditing={isEditing}
                  icon={<Briefcase size={18} />}
                  label="Position"
                  value={profileData.jobTitle}
                // ReadOnly
                />
                <EditableItem
                  isEditing={isEditing}
                  icon={<Building2 size={18} />}
                  label="Department"
                  value={profileData.department}
                // ReadOnly
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'documents' && (
          <div className="space-y-6 animate-in fade-in duration-500">
            <div className="flex justify-between items-center px-2">
              <h3 className="text-[10px] font-black text-neutral-500 uppercase tracking-widest">Vault</h3>
              <button
                onClick={handleUploadDoc}
                className="text-[10px] font-black uppercase text-white bg-neutral-900 border border-neutral-800 px-4 py-2 rounded-lg hover:border-neutral-700 transition-all"
              >
                Upload
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {docs.map((doc) => (
                <DocCard
                  key={doc.id}
                  name={doc.name}
                  size={doc.size}
                  date={doc.date}
                  onDelete={() => deleteDoc(doc.id)}
                  onDownload={() => downloadDoc(doc.name)}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Modal */}
      {showTaxModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 backdrop-blur-md bg-black/60 animate-in fade-in duration-300">
          <div className="w-full max-w-lg bg-[#0d0d0d] border border-neutral-800 rounded-2xl p-10 shadow-2xl space-y-8 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 blur-3xl rounded-full" />

            <header className="flex justify-between items-start">
              <h3 className="text-xl font-bold text-white tracking-tight">Records</h3>
              <button onClick={() => setShowTaxModal(false)} className="p-2 text-neutral-500 hover:text-white bg-neutral-900 border border-neutral-800 rounded-xl">
                <X size={20} />
              </button>
            </header>

            <div className="space-y-4">
              {[
                { label: 'W-2 Statement', year: '2023' },
                { label: 'Form 1095-C', year: '2023' },
              ].map((item, idx) => (
                <div key={idx} className="flex items-center justify-between p-4 bg-black border border-neutral-900 rounded-xl group hover:border-neutral-700 transition-all">
                  <div className="flex items-center gap-3">
                    <FileText size={20} className="text-neutral-500 group-hover:text-white" />
                    <span className="text-sm font-bold text-neutral-300">{item.label}</span>
                  </div>
                  <button className="text-neutral-500 hover:text-white"><Download size={16} /></button>
                </div>
              ))}
            </div>

            <button
              onClick={() => setShowTaxModal(false)}
              className="w-full py-4 bg-white hover:bg-neutral-200 text-black rounded-xl text-sm font-bold transition-all"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const EditableItem: React.FC<{ isEditing: boolean, icon: React.ReactNode, label: string, value: string, onChange?: (v: string) => void }> = ({ isEditing, icon, label, value, onChange }) => (
  <div className="flex items-center gap-4 group">
    <div className="p-2.5 bg-black rounded-xl border border-neutral-900 text-neutral-500 group-hover:text-white transition-colors">{icon}</div>
    <div className="flex flex-col flex-1">
      <span className="text-[10px] font-bold text-neutral-600 uppercase tracking-tight">{label}</span>
      {isEditing && onChange ? (
        <input
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          className="bg-black border-b border-neutral-800 text-white font-bold outline-none focus:border-white transition-all w-full"
        />
      ) : (
        <span className="text-sm font-bold text-neutral-200">{value}</span>
      )}
    </div>
  </div>
);

// ... Rest of components ...

const InfoItem: React.FC<{ icon: React.ReactNode, label: string, value: string }> = ({ icon, label, value }) => (
  <div className="flex items-center gap-4 group">
    <div className="p-2.5 bg-black rounded-xl border border-neutral-900 text-neutral-500 group-hover:text-white transition-colors">{icon}</div>
    <div className="flex flex-col">
      <span className="text-[10px] font-bold text-neutral-600 uppercase tracking-tight">{label}</span>
      <span className="text-sm font-bold text-neutral-200">{value}</span>
    </div>
  </div>
);

const DocCard: React.FC<{ name: string, size: string, date: string, onDelete: () => void, onDownload: () => void }> = ({ name, size, date, onDelete, onDownload }) => (
  <div className="p-6 bg-[#0a0a0a] border border-neutral-900 rounded-2xl hover:border-neutral-700 transition-all group relative shadow-sm">
    <div className="flex justify-between items-start mb-4">
      <FileText size={24} className="text-neutral-600 group-hover:text-white" />
      <div className="flex gap-2">
        <button onClick={onDownload} className="text-neutral-500 hover:text-white"><Download size={14} /></button>
        <button onClick={onDelete} className="text-neutral-500 hover:text-red-400"><Trash2 size={14} /></button>
      </div>
    </div>
    <p className="text-xs font-bold text-neutral-200 truncate">{name}</p>
    <div className="flex justify-between mt-2 text-[10px] font-medium text-neutral-600 uppercase tracking-tighter">
      <span>{size}</span>
      <span>{date}</span>
    </div>
  </div>
);

export default Profile;
