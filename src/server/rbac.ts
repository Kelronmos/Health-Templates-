import { AuditLog, Permission, Role, UserProfile } from '../types/dashboard.js';

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  SUPER_ADMIN: [
    'metrics:read',
    'metrics:export',
    'widgets:customize',
    'alerts:read',
    'alerts:write',
    'server:control',
    'users:manage',
    'database:optimize',
    'audit:read',
  ],
  DEVOPS_ENGINEER: [
    'metrics:read',
    'metrics:export',
    'widgets:customize',
    'alerts:read',
    'alerts:write',
    'server:control',
    'database:optimize',
    'audit:read',
  ],
  DATA_ANALYST: [
    'metrics:read',
    'metrics:export',
    'widgets:customize',
    'alerts:read',
    'audit:read',
  ],
  VIEWER: [
    'metrics:read',
  ],
};

export class RbacManager {
  private users: UserProfile[] = [
    {
      id: 'usr_001',
      name: 'User 1',
      email: 'user1@pulsegrid.internal',
      role: 'SUPER_ADMIN',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=128&auto=format&fit=crop&q=80',
      department: 'Platform Architecture',
      status: 'ACTIVE',
      lastActive: 'Just now',
    },
    {
      id: 'usr_002',
      name: 'User 2',
      email: 'user2@pulsegrid.internal',
      role: 'DEVOPS_ENGINEER',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=128&auto=format&fit=crop&q=80',
      department: 'Site Reliability Engineering',
      status: 'ACTIVE',
      lastActive: '2m ago',
    },
    {
      id: 'usr_003',
      name: 'User 3',
      email: 'user3@pulsegrid.internal',
      role: 'DATA_ANALYST',
      avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=128&auto=format&fit=crop&q=80',
      department: 'Product & Traffic Analytics',
      status: 'ACTIVE',
      lastActive: '14m ago',
    },
    {
      id: 'usr_004',
      name: 'User 4',
      email: 'user4@pulsegrid.internal',
      role: 'VIEWER',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=128&auto=format&fit=crop&q=80',
      department: 'Operations Observer',
      status: 'ACTIVE',
      lastActive: '1h ago',
    },
    {
      id: 'usr_005',
      name: 'User 5',
      email: 'user5@pulsegrid.internal',
      role: 'SUPER_ADMIN',
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=128&auto=format&fit=crop&q=80',
      department: 'Cluster Executive',
      status: 'ACTIVE',
      lastActive: 'Online',
    },
  ];

  private auditLogs: AuditLog[] = [
    {
      id: 'log_seed_1',
      timestamp: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
      userId: 'usr_001',
      userName: 'User 1',
      userRole: 'SUPER_ADMIN',
      action: 'UPDATE_THRESHOLD',
      resource: 'rule_cpu_critical',
      status: 'SUCCESS',
      details: { previousThreshold: 90, newThreshold: 85 },
      ipAddress: '10.0.4.12',
    },
    {
      id: 'log_seed_2',
      timestamp: new Date(Date.now() - 34 * 60 * 1000).toISOString(),
      userId: 'usr_002',
      userName: 'User 2',
      userRole: 'DEVOPS_ENGINEER',
      action: 'REDIS_PURGE_CACHE',
      resource: 'cache:history:*',
      status: 'SUCCESS',
      details: { keysEvicted: 48 },
      ipAddress: '10.0.4.88',
    },
    {
      id: 'log_seed_3',
      timestamp: new Date(Date.now() - 58 * 60 * 1000).toISOString(),
      userId: 'usr_004',
      userName: 'User 4',
      userRole: 'VIEWER',
      action: 'SERVER_REBOOT_ATTEMPT',
      resource: 'cluster:node:us-east-prod-1',
      status: 'DENIED',
      details: { reason: 'Insufficient role permissions for server:control' },
      ipAddress: '192.168.1.104',
    },
  ];

  public getUsers(): UserProfile[] {
    return this.users;
  }

  public getUserById(id: string): UserProfile | undefined {
    return this.users.find((u) => u.id === id);
  }

  public addUser(user: Omit<UserProfile, 'id' | 'lastActive'>): UserProfile {
    const newUser: UserProfile = {
      ...user,
      id: `usr_${Date.now()}`,
      lastActive: 'Just invited',
    };
    this.users.push(newUser);
    this.logAudit({
      userId: 'usr_001',
      userName: 'User 1',
      userRole: 'SUPER_ADMIN',
      action: 'CREATE_USER',
      resource: `users:${newUser.id}`,
      status: 'SUCCESS',
      details: { email: newUser.email, role: newUser.role },
      ipAddress: '127.0.0.1',
    });
    return newUser;
  }

  public updateUserRole(userId: string, newRole: Role, actor: UserProfile): boolean {
    const target = this.users.find((u) => u.id === userId);
    if (!target) return false;

    // Only SUPER_ADMIN can modify user roles
    if (!this.hasPermission(actor.role, 'users:manage')) {
      this.logAudit({
        userId: actor.id,
        userName: actor.name,
        userRole: actor.role,
        action: 'UPDATE_USER_ROLE',
        resource: `users:${userId}`,
        status: 'DENIED',
        details: { attemptedRole: newRole },
        ipAddress: '127.0.0.1',
      });
      return false;
    }

    const oldRole = target.role;
    target.role = newRole;

    this.logAudit({
      userId: actor.id,
      userName: actor.name,
      userRole: actor.role,
      action: 'UPDATE_USER_ROLE',
      resource: `users:${userId}`,
      status: 'SUCCESS',
      details: { user: target.name, oldRole, newRole },
      ipAddress: '127.0.0.1',
    });

    return true;
  }

  public toggleUserStatus(userId: string, actor: UserProfile): boolean {
    if (!this.hasPermission(actor.role, 'users:manage')) {
      this.logAudit({
        userId: actor.id,
        userName: actor.name,
        userRole: actor.role,
        action: 'TOGGLE_USER_STATUS',
        resource: `users:${userId}`,
        status: 'DENIED',
        details: {},
        ipAddress: '127.0.0.1',
      });
      return false;
    }

    const target = this.users.find((u) => u.id === userId);
    if (!target) return false;

    target.status = target.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    this.logAudit({
      userId: actor.id,
      userName: actor.name,
      userRole: actor.role,
      action: 'TOGGLE_USER_STATUS',
      resource: `users:${userId}`,
      status: 'SUCCESS',
      details: { newStatus: target.status },
      ipAddress: '127.0.0.1',
    });

    return true;
  }

  public hasPermission(role: Role, permission: Permission): boolean {
    const perms = ROLE_PERMISSIONS[role] || [];
    return perms.includes(permission);
  }

  public logAudit(log: Omit<AuditLog, 'id' | 'timestamp'>) {
    this.auditLogs.unshift({
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      timestamp: new Date().toISOString(),
      ...log,
    });
    // Keep last 150 audit entries
    if (this.auditLogs.length > 150) {
      this.auditLogs.pop();
    }
  }

  public getAuditLogs(): AuditLog[] {
    return this.auditLogs;
  }
}

export const rbac = new RbacManager();
