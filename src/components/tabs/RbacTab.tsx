import React, { useState } from 'react';
import { AuditLog, Permission, Role, UserProfile } from '../../types/dashboard.js';
import { ROLE_PERMISSIONS } from '../../server/rbac.js';
import {
  Check,
  CheckCircle,
  Clock,
  Filter,
  KeyRound,
  Lock,
  Plus,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';

interface RbacTabProps {
  users: UserProfile[];
  currentUser: UserProfile;
  auditLogs: AuditLog[];
  onUpdateRole: (userId: string, newRole: Role) => void;
  onToggleStatus: (userId: string) => void;
  onAddUser: (user: Omit<UserProfile, 'id' | 'lastActive'>) => void;
}

export const RbacTab: React.FC<RbacTabProps> = ({
  users,
  currentUser,
  auditLogs,
  onUpdateRole,
  onToggleStatus,
  onAddUser,
}) => {
  const [subTab, setSubTab] = useState<'users' | 'permissions' | 'audit'>('users');
  const [searchQuery, setSearchQuery] = useState('');
  const [isInviteOpen, setIsInviteOpen] = useState(false);

  // Invite Form
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Role>('DEVOPS_ENGINEER');
  const [inviteDept, setInviteDept] = useState('Engineering');

  const canManageUsers = currentUser.role === 'SUPER_ADMIN';

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteName || !inviteEmail) return;
    onAddUser({
      name: inviteName,
      email: inviteEmail,
      role: inviteRole,
      department: inviteDept,
      status: 'ACTIVE',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=128&auto=format&fit=crop&q=80',
    });
    setInviteName('');
    setInviteEmail('');
    setIsInviteOpen(false);
  };

  const query = searchQuery.trim().toLowerCase();
  const filteredUsers = users.filter((u) => {
    if (!query) return true;
    return (
      u.name.toLowerCase().includes(query) ||
      u.email.toLowerCase().includes(query) ||
      u.department.toLowerCase().includes(query)
    );
  });

  const roleBadgeStyles: Record<Role, string> = {
    SUPER_ADMIN: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
    DEVOPS_ENGINEER: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    DATA_ANALYST: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
    VIEWER: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  };

  const allPermissionsList: Array<{ key: Permission; name: string; description: string }> = [
    { key: 'metrics:read', name: 'Read Metrics', description: 'View live server health metrics, graphs, and performance widgets' },
    { key: 'metrics:export', name: 'Export Data', description: 'Download CSV / JSON telemetry files and export to Google Drive' },
    { key: 'widgets:customize', name: 'Customize Dashboard', description: 'Add, remove, resize, and reconfigure widget visual styles' },
    { key: 'alerts:read', name: 'View Alerts', description: 'Inspect active threshold breach status and view email dispatch logs' },
    { key: 'alerts:write', name: 'Configure Alert Rules', description: 'Create, update, and delete automated email alert thresholds' },
    { key: 'server:control', name: 'Cluster Control & Stress', description: 'Restart server nodes, flush Redis caches, and run Chaos Monkey' },
    { key: 'users:manage', name: 'User & Role Administration', description: 'Invite users, assign roles, and modify account security status' },
    { key: 'database:optimize', name: 'Database Optimization', description: 'Run query benchmarks, analyze indexes, and view DDL schemas' },
    { key: 'audit:read', name: 'Audit Trail Access', description: 'View immutable security audit logs of all user actions' },
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950/40 border border-slate-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-100">Role-Based Access Control (RBAC) System</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            Manages granular security privileges across 4 standardized roles: Super Admin, DevOps Engineer, Data Analyst, and Viewer. Every administrative decision is immutably recorded in the security audit trail.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => setIsInviteOpen(true)}
            disabled={!canManageUsers}
            className={`flex items-center space-x-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-md ${
              canManageUsers
                ? 'bg-cyan-600 hover:bg-cyan-500 text-white shadow-cyan-950/50 cursor-pointer'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-800'
            }`}
            title={!canManageUsers ? 'Requires SUPER_ADMIN role' : 'Invite a new team member'}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Invite Team Member</span>
          </button>
        </div>
      </div>

      {!canManageUsers && (
        <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/30 text-amber-300 text-xs flex items-center space-x-2">
          <ShieldAlert className="w-4 h-4 flex-shrink-0 text-amber-400" />
          <span>
            You are currently operating as <strong>{currentUser.name} ({currentUser.role})</strong>. User management actions are restricted to <strong>SUPER_ADMIN</strong>. Use the header profile switcher to demo administrative privileges.
          </span>
        </div>
      )}

      {/* Main Sub Tabs */}
      <div className="flex items-center space-x-2 border-b border-slate-800 text-xs font-semibold">
        <button
          onClick={() => setSubTab('users')}
          className={`flex items-center space-x-2 pb-2.5 px-2 border-b-2 transition-all ${
            subTab === 'users'
              ? 'border-cyan-400 text-cyan-300 font-bold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Team Directory & Roles ({users.length})</span>
        </button>

        <button
          onClick={() => setSubTab('permissions')}
          className={`flex items-center space-x-2 pb-2.5 px-2 border-b-2 transition-all ${
            subTab === 'permissions'
              ? 'border-cyan-400 text-cyan-300 font-bold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <KeyRound className="w-4 h-4" />
          <span>Permissions Matrix</span>
        </button>

        <button
          onClick={() => setSubTab('audit')}
          className={`flex items-center space-x-2 pb-2.5 px-2 border-b-2 transition-all ${
            subTab === 'audit'
              ? 'border-cyan-400 text-cyan-300 font-bold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Immutable Audit Trail ({auditLogs.length})</span>
        </button>
      </div>

      {/* Tab 1: Users Directory */}
      {subTab === 'users' && (
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-800/80">
            <div className="relative w-full max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-cyan-400/80 pointer-events-none" />
              <input
                type="text"
                aria-label="Filter users by name or email"
                placeholder="Filter users by name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-9 py-2 rounded-xl bg-slate-800/90 border border-slate-700/80 text-xs text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 focus:border-cyan-400 font-medium transition-all shadow-inner"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-2.5 p-0.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-700/60 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center space-x-2 text-xs text-slate-400 font-mono">
              {query && (
                <span className="px-2 py-0.5 rounded-full bg-cyan-950/80 text-cyan-300 border border-cyan-800 text-[10px] font-semibold">
                  Filtered
                </span>
              )}
              <span>
                Showing <strong className="text-slate-200">{filteredUsers.length}</strong> of{' '}
                <strong className="text-slate-200">{users.length}</strong> members
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-slate-950 text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="p-3">User & Identity</th>
                  <th className="p-3">Department</th>
                  <th className="p-3">Assigned Role</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Last Active</th>
                  <th className="p-3 text-right">Role Management</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {filteredUsers.length > 0 ? (
                  filteredUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="p-3">
                        <div className="flex items-center space-x-2.5">
                          <img src={user.avatar} alt="" className="w-8 h-8 rounded-lg object-cover" />
                          <div>
                            <div className="font-bold text-slate-100 flex items-center space-x-1.5">
                              <span>{user.name}</span>
                              {user.id === currentUser.id && (
                                <span className="text-[9px] px-1 rounded bg-cyan-950 text-cyan-400 border border-cyan-800">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400">{user.email}</div>
                          </div>
                        </div>
                      </td>

                      <td className="p-3 text-slate-400 font-sans">{user.department}</td>

                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${roleBadgeStyles[user.role]}`}>
                          {user.role}
                        </span>
                      </td>

                      <td className="p-3">
                        <span className={`inline-flex items-center space-x-1 text-[11px] font-semibold ${
                          user.status === 'ACTIVE' ? 'text-emerald-400' : 'text-slate-500'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${user.status === 'ACTIVE' ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                          <span>{user.status}</span>
                        </span>
                      </td>

                      <td className="p-3 text-slate-400">{user.lastActive}</td>

                      <td className="p-3 text-right space-x-2">
                        {canManageUsers ? (
                          <div className="inline-flex items-center space-x-2">
                            <select
                              value={user.role}
                              onChange={(e) => onUpdateRole(user.id, e.target.value as Role)}
                              className="bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-2 py-1 font-mono focus:outline-none focus:border-cyan-500"
                            >
                              <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                              <option value="DEVOPS_ENGINEER">DEVOPS_ENGINEER</option>
                              <option value="DATA_ANALYST">DATA_ANALYST</option>
                              <option value="VIEWER">VIEWER</option>
                            </select>

                            <button
                              onClick={() => onToggleStatus(user.id)}
                              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] transition-colors"
                            >
                              {user.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-500 text-[11px] flex items-center justify-end space-x-1">
                            <Lock className="w-3 h-3" />
                            <span>Protected</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center space-y-2">
                        <Search className="w-8 h-8 text-slate-600" />
                        <p className="text-sm font-semibold text-slate-200">
                          No users found matching "{searchQuery}"
                        </p>
                        <p className="text-xs text-slate-500">
                          Try searching by a different name, email, or department.
                        </p>
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="mt-2 px-3 py-1.5 rounded-lg bg-cyan-900/40 hover:bg-cyan-900/60 text-cyan-300 border border-cyan-800/60 text-xs font-semibold transition-colors"
                        >
                          Clear Search Filter
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Permissions Matrix */}
      {subTab === 'permissions' && (
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <div className="pb-3 border-b border-slate-800">
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider font-mono">
              Granular Role-Based Permissions Grid
            </h3>
            <p className="text-xs text-slate-400">Authoritative capability map enforced across API routes and client actions</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-slate-950 text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="p-3">Permission Token & Scope</th>
                  <th className="p-3 text-center">SUPER_ADMIN</th>
                  <th className="p-3 text-center">DEVOPS_ENGINEER</th>
                  <th className="p-3 text-center">DATA_ANALYST</th>
                  <th className="p-3 text-center">VIEWER</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {allPermissionsList.map((perm) => (
                  <tr key={perm.key} className="hover:bg-slate-800/40">
                    <td className="p-3">
                      <div className="font-bold text-cyan-400">{perm.key}</div>
                      <div className="text-[11px] text-slate-400 font-sans mt-0.5">{perm.description}</div>
                    </td>
                    {(['SUPER_ADMIN', 'DEVOPS_ENGINEER', 'DATA_ANALYST', 'VIEWER'] as Role[]).map((role) => {
                      const has = (ROLE_PERMISSIONS[role] || []).includes(perm.key);
                      return (
                        <td key={role} className="p-3 text-center">
                          {has ? (
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-800/80 text-slate-600">
                              <X className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Immutable Audit Trail */}
      {subTab === 'audit' && (
        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider font-mono">
                Security Audit Trail & Governance Log
              </h3>
              <p className="text-xs text-slate-400">Non-repudiable log of all role modifications, access attempts, and cluster events</p>
            </div>
            <span className="text-xs font-mono text-emerald-400 flex items-center space-x-1">
              <ShieldCheck className="w-4 h-4" />
              <span>Immutable Ledger Verified</span>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-slate-950 text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="p-3">Timestamp</th>
                  <th className="p-3">Operator</th>
                  <th className="p-3">Role</th>
                  <th className="p-3">Action</th>
                  <th className="p-3">Target Resource</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Origin IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="p-3 text-slate-400 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </td>
                    <td className="p-3 font-semibold text-slate-100">{log.userName}</td>
                    <td className="p-3">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${roleBadgeStyles[log.userRole]}`}>
                        {log.userRole}
                      </span>
                    </td>
                    <td className="p-3 text-cyan-400 font-bold">{log.action}</td>
                    <td className="p-3 text-slate-400">{log.resource}</td>
                    <td className="p-3">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                        log.status === 'SUCCESS'
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                      }`}>
                        {log.status}
                      </span>
                    </td>
                    <td className="p-3 text-slate-500">{log.ipAddress}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Invite User Modal */}
      {isInviteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <form
            onSubmit={handleInvite}
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-base font-bold text-slate-100">Invite New Team Member</h3>
              <button type="button" onClick={() => setIsInviteOpen(false)} className="text-slate-400 hover:text-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. User 6"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Work Email</label>
                <input
                  type="email"
                  required
                  placeholder="user6@pulsegrid.internal"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Assigned Role</label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as Role)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 font-mono"
                  >
                    <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                    <option value="DEVOPS_ENGINEER">DEVOPS_ENGINEER</option>
                    <option value="DATA_ANALYST">DATA_ANALYST</option>
                    <option value="VIEWER">VIEWER</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Department</label>
                  <input
                    type="text"
                    value={inviteDept}
                    onChange={(e) => setInviteDept(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100"
                  />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => setIsInviteOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold"
              >
                Grant Access & Send Invite
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
