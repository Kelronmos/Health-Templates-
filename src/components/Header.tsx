import React, { useState } from 'react';
import { Role, UserProfile } from '../types/dashboard.js';
import {
  Activity,
  AlertOctagon,
  Bell,
  Cpu,
  Database,
  Flame,
  Globe,
  HardDrive,
  History,
  Layers,
  LogOut,
  Pause,
  Play,
  RotateCcw,
  Server,
  Shield,
  ShieldCheck,
  User,
  Users,
  Zap,
} from 'lucide-react';
import { googleLogout, googleSignIn } from '../lib/googleAuth.js';

interface HeaderProps {
  activeTab: 'dashboard' | 'historical' | 'alerts' | 'rbac' | 'redis' | 'database' | 'medical';
  setActiveTab: (tab: 'dashboard' | 'historical' | 'alerts' | 'rbac' | 'redis' | 'database' | 'medical') => void;
  currentUser: UserProfile;
  allUsers: UserProfile[];
  onSwitchUser: (user: UserProfile) => void;
  selectedServer: string;
  onSelectServer: (server: string) => void;
  isLiveStreaming: boolean;
  onToggleStreaming: () => void;
  unreadAlertsCount: number;
  onOpenChaosModal: () => void;
  chaosRemainingSec: number;
  googleUser: any;
  onGoogleAuthChange: (user: any) => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  currentUser,
  allUsers,
  onSwitchUser,
  selectedServer,
  onSelectServer,
  isLiveStreaming,
  onToggleStreaming,
  unreadAlertsCount,
  onOpenChaosModal,
  chaosRemainingSec,
  googleUser,
  onGoogleAuthChange,
}) => {
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const handleGoogleLogin = async () => {
    setIsSigningIn(true);
    try {
      const res = await googleSignIn();
      if (res) {
        onGoogleAuthChange(res.user);
      }
    } catch (err) {
      console.error('Google Sign in failed:', err);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleLogout = async () => {
    await googleLogout();
    onGoogleAuthChange(null);
  };

  const roleColors: Record<Role, string> = {
    SUPER_ADMIN: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    DEVOPS_ENGINEER: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    DATA_ANALYST: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    VIEWER: 'bg-slate-500/20 text-slate-300 border-slate-500/40',
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-800 bg-slate-950/90 backdrop-blur-xl shadow-xl">
      {/* Top Main Navigation Bar */}
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        
        {/* Brand & Live Heartbeat */}
        <div className="flex items-center space-x-6">
          <div className="flex items-center space-x-3 cursor-pointer" onClick={() => setActiveTab('dashboard')}>
            <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-600 via-cyan-500 to-emerald-400 p-0.5 shadow-cyan-500/20 shadow-lg">
              <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                <Activity className="w-5 h-5 text-cyan-400 animate-pulse" />
              </div>
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-lg font-black tracking-tight bg-gradient-to-r from-slate-100 via-cyan-200 to-cyan-400 bg-clip-text text-transparent">
                  PULSEGRID
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800/80 font-semibold uppercase">
                  v3.0 Real-Time
                </span>
              </div>
              <div className="text-[10px] text-slate-400 flex items-center space-x-1.5 font-mono">
                <span className={`w-1.5 h-1.5 rounded-full ${isLiveStreaming ? 'bg-emerald-400 animate-ping' : 'bg-amber-400'}`} />
                <span>{isLiveStreaming ? 'Redis L1 Buffer Active (1s SSE)' : 'Live Stream Paused'}</span>
              </div>
            </div>
          </div>

          {/* Server Node Selector */}
          <div className="hidden md:flex items-center space-x-2 pl-4 border-l border-slate-800">
            <Server className="w-3.5 h-3.5 text-slate-500" />
            <select
              value={selectedServer}
              onChange={(e) => onSelectServer(e.target.value)}
              className="bg-slate-900 border border-slate-800 text-xs text-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-cyan-500 font-mono"
            >
              <option value="us-east-prod-1">us-east-prod-1 (US Virginia)</option>
              <option value="eu-west-prod-2">eu-west-prod-2 (EU Frankfurt)</option>
              <option value="ap-southeast-prod-1">ap-southeast-prod-1 (Singapore)</option>
            </select>
          </div>
        </div>

        {/* Center Navigation Tabs */}
        <nav className="hidden lg:flex items-center space-x-1 bg-slate-900/80 p-1 rounded-xl border border-slate-800/80 text-xs font-medium">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'dashboard'
                ? 'bg-cyan-500/20 text-cyan-300 font-semibold shadow-inner'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Health & Widgets</span>
          </button>

          <button
            onClick={() => setActiveTab('historical')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'historical'
                ? 'bg-cyan-500/20 text-cyan-300 font-semibold shadow-inner'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Historical Trends</span>
          </button>

          <button
            onClick={() => setActiveTab('alerts')}
            className={`relative flex items-center space-x-1.5 px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'alerts'
                ? 'bg-cyan-500/20 text-cyan-300 font-semibold shadow-inner'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Automated Alerts</span>
            {unreadAlertsCount > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-rose-500 text-white animate-pulse">
                {unreadAlertsCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('rbac')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'rbac'
                ? 'bg-cyan-500/20 text-cyan-300 font-semibold shadow-inner'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>RBAC Security</span>
          </button>

          <button
            onClick={() => setActiveTab('redis')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'redis'
                ? 'bg-cyan-500/20 text-cyan-300 font-semibold shadow-inner'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-red-400" />
            <span>Redis Console</span>
          </button>

          <button
            onClick={() => setActiveTab('database')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'database'
                ? 'bg-cyan-500/20 text-cyan-300 font-semibold shadow-inner'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            <span>Query Optimizer</span>
          </button>

          <button
            onClick={() => setActiveTab('medical')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg transition-all ${
              activeTab === 'medical'
                ? 'bg-indigo-500/20 text-indigo-300 font-semibold shadow-inner border border-indigo-500/40'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <Shield className="w-3.5 h-3.5 text-indigo-400" />
            <span>SWI Authority Gate</span>
          </button>
        </nav>

        {/* Right Action Controls */}
        <div className="flex items-center space-x-3">
          {/* Chaos Simulator Trigger */}
          <button
            onClick={onOpenChaosModal}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
              chaosRemainingSec > 0
                ? 'bg-rose-500/30 text-rose-300 border-rose-500 animate-pulse'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
            }`}
            title="Inject traffic spikes, CPU stress, or memory leaks"
          >
            <Flame className={`w-3.5 h-3.5 ${chaosRemainingSec > 0 ? 'text-rose-400' : 'text-amber-400'}`} />
            <span>
              {chaosRemainingSec > 0 ? `Chaos Active (${chaosRemainingSec}s)` : 'Chaos Monkey'}
            </span>
          </button>

          {/* Pause / Play Live Stream */}
          <button
            onClick={onToggleStreaming}
            className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
            title={isLiveStreaming ? 'Pause Real-time stream' : 'Resume Real-time stream'}
          >
            {isLiveStreaming ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 text-emerald-400" />}
          </button>

          {/* Google Workspace Auth Status */}
          {googleUser ? (
            <div className="hidden xl:flex items-center space-x-2 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-xs">
              <img
                src={googleUser.photoURL || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=64'}
                alt=""
                className="w-5 h-5 rounded-full"
              />
              <span className="text-slate-200 truncate max-w-[120px] font-mono text-[11px]">
                {googleUser.email}
              </span>
              <button
                onClick={handleGoogleLogout}
                title="Disconnect Google Workspace"
                className="text-slate-500 hover:text-rose-400 ml-1"
              >
                <LogOut className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <button
              onClick={handleGoogleLogin}
              disabled={isSigningIn}
              className="hidden xl:flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-slate-500 text-slate-200 text-xs font-medium transition-all"
              title="Connect Gmail & Google Drive for automated alerts and backups"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>{isSigningIn ? 'Connecting...' : 'Google Workspace'}</span>
            </button>
          )}

          {/* Active User / Role Switcher */}
          <div className="relative">
            <button
              onClick={() => setUserDropdownOpen(!userDropdownOpen)}
              className="flex items-center space-x-2 p-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all"
            >
              <img src={currentUser.avatar} alt={currentUser.name} className="w-7 h-7 rounded-lg object-cover" />
              <div className="text-left hidden sm:block">
                <div className="text-xs font-semibold text-slate-200 leading-tight">{currentUser.name}</div>
                <div className={`text-[9px] font-mono px-1 py-0.2 rounded border font-bold ${roleColors[currentUser.role]}`}>
                  {currentUser.role.replace('_', ' ')}
                </div>
              </div>
            </button>

            {/* Dropdown Menu */}
            {userDropdownOpen && (
              <div className="absolute right-0 mt-2 w-64 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl p-2 z-50 animate-in fade-in slide-in-from-top-2">
                <div className="px-2 py-1.5 text-[11px] font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-800 mb-1">
                  Switch Active Role (RBAC Demo)
                </div>
                <div className="space-y-1">
                  {allUsers.map((user) => (
                    <button
                      key={user.id}
                      onClick={() => {
                        onSwitchUser(user);
                        setUserDropdownOpen(false);
                      }}
                      className={`w-full flex items-center space-x-2.5 p-2 rounded-lg text-left text-xs transition-colors ${
                        currentUser.id === user.id
                          ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/30'
                          : 'hover:bg-slate-800 text-slate-300'
                      }`}
                    >
                      <img src={user.avatar} alt="" className="w-6 h-6 rounded-md object-cover" />
                      <div className="flex-1 truncate">
                        <div className="font-semibold text-slate-100">{user.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{user.role}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

        </div>
      </div>

      {/* Mobile Sub-Navigation Bar */}
      <div className="lg:hidden flex items-center overflow-x-auto px-4 py-2 border-t border-slate-800 text-xs space-x-2 no-scrollbar">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`px-2.5 py-1 rounded-md whitespace-nowrap ${activeTab === 'dashboard' ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400'}`}
        >
          Health & Widgets
        </button>
        <button
          onClick={() => setActiveTab('historical')}
          className={`px-2.5 py-1 rounded-md whitespace-nowrap ${activeTab === 'historical' ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400'}`}
        >
          Historical Trends
        </button>
        <button
          onClick={() => setActiveTab('alerts')}
          className={`px-2.5 py-1 rounded-md whitespace-nowrap ${activeTab === 'alerts' ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400'}`}
        >
          Alerts ({unreadAlertsCount})
        </button>
        <button
          onClick={() => setActiveTab('rbac')}
          className={`px-2.5 py-1 rounded-md whitespace-nowrap ${activeTab === 'rbac' ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400'}`}
        >
          RBAC Security
        </button>
        <button
          onClick={() => setActiveTab('redis')}
          className={`px-2.5 py-1 rounded-md whitespace-nowrap ${activeTab === 'redis' ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400'}`}
        >
          Redis Console
        </button>
        <button
          onClick={() => setActiveTab('database')}
          className={`px-2.5 py-1 rounded-md whitespace-nowrap ${activeTab === 'database' ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-400'}`}
        >
          Query Optimizer
        </button>
        <button
          onClick={() => setActiveTab('medical')}
          className={`px-2.5 py-1 rounded-md whitespace-nowrap ${activeTab === 'medical' ? 'bg-indigo-500 text-white font-bold' : 'text-slate-400'}`}
        >
          SWI Authority
        </button>
      </div>
    </header>
  );
};
