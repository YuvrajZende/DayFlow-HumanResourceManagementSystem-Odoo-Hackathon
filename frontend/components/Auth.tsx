
/**
 * Authentication Component
 * 
 * Enterprise-grade login/register form with role selection.
 * Integrates with Auth.js backend for secure authentication.
 */

import React, { useState } from 'react';
import { UserRole } from '../types';
import { Shield, User as UserIcon, Mail, Lock, Building2, AlertCircle, Loader2, Eye, EyeOff } from 'lucide-react';
import { authApi, authStorage } from '../services/api';

interface AuthProps {
  onLogin: (role: UserRole, email?: string) => void;
}

const Auth: React.FC<AuthProps> = ({ onLogin }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [selectedRole, setSelectedRole] = useState<UserRole>('Admin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const validatePassword = (password: string): boolean => {
    // At least 8 characters, 1 uppercase, 1 lowercase, 1 number
    // Simple check for now as backend handles stronger validation
    return password.length >= 4; // Relaxed for seeding (password123)
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validation
    if (!email.trim()) {
      setError('Email is required');
      return;
    }

    if (!validateEmail(email)) {
      setError('Please enter a valid email address');
      return;
    }

    if (!password.trim()) {
      setError('Password is required');
      return;
    }

    setIsLoading(true);

    try {
      if (isLogin) {
        // Real Backend Login
        const response = await authApi.login({ email, password });
        console.log("Login User:", response);

        if (response && response.access_token) {
          authStorage.setToken(response.access_token);

          // Backend returns: { access_token, token_type, user: { ... } }
          // Ensure user matches UserData interface
          const userData = response.user;

          // Map backend role to frontend UserRole
          // Backend role: 'admin' | 'hr' | 'employee'
          // Frontend UserRole: 'Admin' | 'Employee'
          // Note: userData.role comes from backend enum (lowercase)
          let role: UserRole = 'Employee';
          if (userData.role === 'admin' || userData.role === 'hr') {
            role = 'Admin';
          }

          // Update stored user
          authStorage.setUser(userData);

          onLogin(role, email);
        } else {
          throw new Error("Invalid response from server");
        }
      } else {
        // Registration
        throw new Error("Public registration is disabled. Please contact Admin.");
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-6 relative overflow-hidden">
      {/* Background Decorative Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-white/[0.02] blur-[120px] rounded-full pointer-events-none" />

      <div className="w-full max-w-md space-y-10 relative z-10">
        {/* Logo and Title */}
        <div className="text-center space-y-4">
          <div className="w-20 h-20 bg-white rounded-[2rem] flex items-center justify-center mx-auto mb-6 shadow-2xl rotate-3 hover:rotate-0 transition-transform duration-500">
            <div className="w-10 h-10 border-4 border-black rounded-full" />
          </div>
          <h1 className="text-4xl font-black text-white tracking-tighter">Dayflow</h1>
          <p className="text-neutral-500 font-medium">Simplify your core workday operations.</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-[#0d0d0d] border border-neutral-800 rounded-[2.5rem] p-10 shadow-2xl space-y-8">
          {/* Error Message */}
          {error && (
            <div className="flex items-center gap-3 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
              <AlertCircle size={18} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Role Segmented Control (Visual Only - Role determined by credentials) */}
          <div className="space-y-3">
            <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest text-center block">
              Login As
            </label>
            <div className="p-1 bg-black border border-neutral-900 rounded-2xl flex relative overflow-hidden opacity-80 cursor-not-allowed" title="Role determined by credentials">
              <div
                className={`absolute inset-y-1 w-[calc(50%-4px)] bg-neutral-800 border border-neutral-700 rounded-xl transition-all duration-300 ease-out z-0 ${selectedRole === 'Employee' ? 'translate-x-[calc(100%+4px)]' : 'translate-x-0'
                  }`}
              />
              <button
                type="button"
                onClick={() => setSelectedRole('Admin')}
                className={`flex-1 py-3 flex items-center justify-center gap-2 text-xs font-black uppercase tracking-widest transition-colors relative z-10 ${selectedRole === 'Admin' ? 'text-white' : 'text-neutral-600 hover:text-neutral-400'
                  }`}
              >
                <Shield size={14} /> Admin / HR
              </button>
              <button
                type="button"
                onClick={() => setSelectedRole('Employee')}
                className={`flex-1 py-3 flex items-center justify-center gap-2 text-xs font-black uppercase tracking-widest transition-colors relative z-10 ${selectedRole === 'Employee' ? 'text-white' : 'text-neutral-600 hover:text-neutral-400'
                  }`}
              >
                <UserIcon size={14} /> Employee
              </button>
            </div>
          </div>

          <div className="space-y-6">
            {/* Email Input */}
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-[0.2em] flex items-center gap-2">
                <Mail size={12} /> Work Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@dayflow.io"
                className="w-full bg-black border border-neutral-800 rounded-xl px-4 py-4 text-white focus:outline-none focus:border-neutral-600 focus:ring-1 focus:ring-neutral-600 transition-all font-medium placeholder:text-neutral-700"
                disabled={isLoading}
                autoComplete="email"
              />
            </div>

            {/* Password Input */}
            <div className="space-y-2">
              <div className="flex justify-between">
                <label className="text-[10px] font-bold text-neutral-500 uppercase tracking-[0.2em] flex items-center gap-2">
                  <Lock size={12} /> Password
                </label>
                {isLogin && (
                  <button
                    type="button"
                    className="text-[10px] font-bold text-neutral-600 hover:text-neutral-400 transition-colors"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-black border border-neutral-800 rounded-xl px-4 py-4 pr-12 text-white focus:outline-none focus:border-neutral-600 focus:ring-1 focus:ring-neutral-600 transition-all font-medium placeholder:text-neutral-700"
                  disabled={isLoading}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300 transition-colors"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-white hover:bg-neutral-200 disabled:bg-neutral-800 disabled:text-neutral-500 text-black font-black py-4 rounded-xl transition-all shadow-xl active:scale-[0.98] text-sm uppercase tracking-widest flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                {isLogin ? 'Authenticating...' : 'Creating Account...'}
              </>
            ) : (
              isLogin ? `Sign In` : 'Create Account'
            )}
          </button>
        </form>

        {/* Toggle Login/Register */}
        <div className="text-center">
          <button
            onClick={() => {
              setIsLogin(!isLogin);
              setError(null);
            }}
            className="text-xs font-bold text-neutral-500 hover:text-white transition-colors uppercase tracking-widest"
            disabled={isLoading}
          >
            {isLogin ? "No account? Contact System Admin" : "Already have an account? Sign In"}
          </button>
        </div>

        {/* Security Notice */}
        <div className="text-center">
          <p className="text-[10px] text-neutral-700">
            🔒 Secured by enterprise-grade encryption
          </p>
        </div>
      </div>
    </div>
  );
};

export default Auth;
