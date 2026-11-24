import React, { useEffect, useRef, useState } from 'react';
import {
  AlertRule,
  AuditLog,
  EmailNotification,
  Role,
  ServerMetrics,
  UserAnalytics,
  UserProfile,
} from './types/dashboard.js';
import { Header } from './components/Header.js';
import { DashboardTab } from './components/tabs/DashboardTab.js';
import { HistoricalTab } from './components/tabs/HistoricalTab.js';
import { AlertsTab } from './components/tabs/AlertsTab.js';
import { RbacTab } from './components/tabs/RbacTab.js';
import { RedisConsoleTab } from './components/tabs/RedisConsoleTab.js';
import { DatabaseOptimizerTab } from './components/tabs/DatabaseOptimizerTab.js';
import { MedicalAuthorityTab } from './components/tabs/MedicalAuthorityTab.js';
import { ChaosModal } from './components/modals/ChaosModal.js';
import { initAuth } from './lib/googleAuth.js';
import { Bell, Flame, ShieldAlert, Sparkles, X } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<
    'dashboard' | 'historical' | 'alerts' | 'rbac' | 'redis' | 'database' | 'medical'
  >('dashboard');

  const [selectedServer, setSelectedServer] = useState('us-east-prod-1');
  const [isLiveStreaming, setIsLiveStreaming] = useState(true);
  const [timeRange, setTimeRange] = useState<'15m' | '1h' | '24h' | '7d' | '30d'>('1h');
  const [isChaosOpen, setIsChaosOpen] = useState(false);

  // Core Telemetry State
  const [metrics, setMetrics] = useState<ServerMetrics>({
    timestamp: Date.now(),
    cpu: {
      usagePercent: 44.5,
      cores: [42, 45, 48, 43],
      loadAvg: [1.82, 1.65, 1.48],
      processes: 148,
      temperatureC: 52,
    },
    memory: {
      heapUsedMB: 284,
      heapTotalMB: 480,
      rssMB: 612,
      externalMB: 38,
      systemTotalMB: 16384,
      systemFreeMB: 8420,
      usagePercent: 58.4,
    },
    network: {
      requestsPerSec: 248,
      trafficBytesIn: 1024 * 1024 * 3.4,
      trafficBytesOut: 1024 * 1024 * 9.8,
      activeConnections: 480,
      trafficSpikeDetected: false,
      spikeAnomalyScore: 12,
    },
    http: {
      latencyP50: 18.4,
      latencyP95: 42.1,
      latencyP99: 78.5,
      status2xx: 242,
      status4xx: 5,
      status5xx: 1,
      errorRatePercent: 0.4,
    },
    eventLoop: {
      lagMs: 0.92,
      utilizationPercent: 32.4,
    },
    disk: {
      readBytesSec: 1024 * 1024 * 14.2,
      writeBytesSec: 1024 * 1024 * 22.1,
      diskUsagePercent: 54.2,
    },
  });

  const [analytics, setAnalytics] = useState<UserAnalytics>({
    activeUsersNow: 1284,
    totalSessionsToday: 49120,
    bounceRatePercent: 28.4,
    avgSessionDurationSec: 342,
    topEndpoints: [
      { path: '/api/v1/telemetry/live', callsPerSec: 142, latencyMs: 3.4, errorRate: 0.05 },
      { path: '/api/v1/checkout/payment', callsPerSec: 64, latencyMs: 48.2, errorRate: 0.2 },
      { path: '/api/v1/products/search', callsPerSec: 88, latencyMs: 18.9, errorRate: 0.1 },
      { path: '/api/v1/auth/session', callsPerSec: 42, latencyMs: 12.1, errorRate: 0.0 },
    ],
    geoTraffic: [
      { country: 'United States', code: 'US', requests: 42800, percentage: 38.5 },
      { country: 'Germany', code: 'DE', requests: 18400, percentage: 16.5 },
      { country: 'United Kingdom', code: 'GB', requests: 14200, percentage: 12.8 },
      { country: 'Japan', code: 'JP', requests: 11200, percentage: 10.1 },
      { country: 'India', code: 'IN', requests: 9400, percentage: 8.4 },
    ],
    devices: [
      { type: 'Desktop (macOS/Win/Linux)', percentage: 58.2 },
      { type: 'Mobile (iOS/Android)', percentage: 36.4 },
      { type: 'Tablet / Other', percentage: 5.4 },
    ],
    browsers: [
      { name: 'Chrome', percentage: 64.2 },
      { name: 'Safari', percentage: 19.8 },
      { name: 'Firefox', percentage: 8.4 },
      { name: 'Edge', percentage: 5.6 },
    ],
  });

  const [redisStats, setRedisStats] = useState<any>({
    connected: true,
    version: '7.2.4-PulseGrid',
    uptimeSeconds: 3840,
    usedMemoryBytes: 2411840,
    usedMemoryHuman: '2.30M',
    totalKeys: 18,
    opsPerSecond: 148,
    cacheHitRatioPercent: 98.4,
    hitsCount: 2410,
    missesCount: 42,
    pubSubChannels: 4,
    evictedKeys: 0,
  });

  const [chaosRemainingSec, setChaosRemainingSec] = useState(0);

  // Rolling Histories (keep last 60 points)
  const [metricHistories, setMetricHistories] = useState<{
    cpu: Array<{ timestamp: number; value: number }>;
    memory: Array<{ timestamp: number; value: number }>;
    traffic: Array<{ timestamp: number; value: number }>;
    latency: Array<{ timestamp: number; value: number }>;
    errorRate: Array<{ timestamp: number; value: number }>;
    disk: Array<{ timestamp: number; value: number }>;
  }>(() => {
    const now = Date.now();
    const initPoints = (base: number, variance: number) =>
      Array.from({ length: 40 }).map((_, i) => ({
        timestamp: now - (40 - i) * 1000,
        value: Number(Math.max(10, base + (Math.sin(i / 3) * variance) + (Math.random() - 0.5) * 4).toFixed(1)),
      }));

    return {
      cpu: initPoints(45, 12),
      memory: initPoints(58, 6),
      traffic: initPoints(240, 45),
      latency: initPoints(42, 14),
      errorRate: initPoints(0.6, 0.4),
      disk: initPoints(54, 2),
    };
  });

  // Alerts & Notifications
  const [rules, setRules] = useState<AlertRule[]>([]);
  const [notifications, setNotifications] = useState<EmailNotification[]>([]);
  const [liveBannerAlert, setLiveBannerAlert] = useState<EmailNotification | null>(null);

  // RBAC State
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [currentUser, setCurrentUser] = useState<UserProfile>({
    id: 'usr_001',
    name: 'User 1',
    email: 'user1@pulsegrid.internal',
    role: 'SUPER_ADMIN',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=128&auto=format&fit=crop&q=80',
    department: 'Platform Architecture',
    status: 'ACTIVE',
    lastActive: 'Just now',
  });
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Google Workspace User
  const [googleUser, setGoogleUser] = useState<any>(null);

  // SSE Stream Listener
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    // 1. Initial snapshot fetch
    fetch('/api/telemetry/live')
      .then((r) => r.json())
      .then((d) => {
        if (d.metrics) setMetrics(d.metrics);
        if (d.analytics) setAnalytics(d.analytics);
        if (d.redis) setRedisStats(d.redis);
        if (d.chaos) setChaosRemainingSec(d.chaos.durationRemainingSec || 0);
      })
      .catch((err) => console.warn('Snapshot fetch warning:', err));

    // 2. Fetch Rules and Notifications
    fetch('/api/alerts/rules')
      .then((r) => r.json())
      .then(setRules)
      .catch(() => {});

    fetch('/api/alerts/notifications')
      .then((r) => r.json())
      .then(setNotifications)
      .catch(() => {});

    // 3. Fetch RBAC users and audit logs
    fetch('/api/rbac/users')
      .then((r) => r.json())
      .then((u) => {
        if (Array.isArray(u) && u.length > 0) {
          setUsers(u);
          setCurrentUser(u[0]);
        }
      })
      .catch(() => {});

    fetch('/api/rbac/audit')
      .then((r) => r.json())
      .then(setAuditLogs)
      .catch(() => {});

    // 4. Initialize Google Workspace Auth
    initAuth(
      (user) => setGoogleUser(user),
      () => setGoogleUser(null)
    );
  }, []);

  // Real-time SSE streaming connection
  useEffect(() => {
    if (!isLiveStreaming) {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      return;
    }

    const es = new EventSource('/api/telemetry/stream');
    eventSourceRef.current = es;

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.metrics) {
          const m = data.metrics as ServerMetrics;
          setMetrics(m);

          // Append to rolling histories
          setMetricHistories((prev) => ({
            cpu: [...prev.cpu.slice(-59), { timestamp: m.timestamp, value: m.cpu.usagePercent }],
            memory: [...prev.memory.slice(-59), { timestamp: m.timestamp, value: m.memory.usagePercent }],
            traffic: [...prev.traffic.slice(-59), { timestamp: m.timestamp, value: m.network.requestsPerSec }],
            latency: [...prev.latency.slice(-59), { timestamp: m.timestamp, value: m.http.latencyP95 }],
            errorRate: [...prev.errorRate.slice(-59), { timestamp: m.timestamp, value: m.http.errorRatePercent }],
            disk: [...prev.disk.slice(-59), { timestamp: m.timestamp, value: m.disk.diskUsagePercent }],
          }));
        }

        if (data.analytics) setAnalytics(data.analytics);
        if (data.redis) setRedisStats(data.redis);
        if (data.chaos) setChaosRemainingSec(data.chaos.durationRemainingSec || 0);
      } catch (err) {
        console.error('Error parsing SSE data:', err);
      }
    };

    es.onerror = () => {
      console.warn('SSE connection error, closing stream');
      es.close();
    };

    return () => {
      es.close();
    };
  }, [isLiveStreaming]);

  // Periodic poll for notifications & audit logs
  useEffect(() => {
    const timer = setInterval(() => {
      fetch('/api/alerts/notifications')
        .then((r) => r.json())
        .then((items) => {
          if (Array.isArray(items)) {
            setNotifications(items);
            const latest = items[0];
            if (latest && !latest.acknowledged && Date.now() - new Date(latest.timestamp).getTime() < 8000) {
              setLiveBannerAlert(latest);
            }
          }
        })
        .catch(() => {});
    }, 4000);

    return () => clearInterval(timer);
  }, []);

  // --- Handlers ---
  const handleUpdateRule = async (id: string, updates: Partial<AlertRule>) => {
    await fetch(`/api/alerts/rules/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, ...updates } : r)));
  };

  const handleAddRule = async (newRule: Omit<AlertRule, 'id' | 'status'>) => {
    const res = await fetch('/api/alerts/rules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newRule),
    });
    const created = await res.json();
    setRules((prev) => [...prev, created]);
  };

  const handleDeleteRule = async (id: string) => {
    await fetch(`/api/alerts/rules/${id}`, { method: 'DELETE' });
    setRules((prev) => prev.filter((r) => r.id !== id));
  };

  const handleAcknowledgeNotification = async (id: string) => {
    await fetch(`/api/alerts/acknowledge/${id}`, { method: 'POST' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, acknowledged: true } : n)));
    if (liveBannerAlert?.id === id) setLiveBannerAlert(null);
  };

  const handleSendTestEmail = async (recipient: string) => {
    const res = await fetch('/api/alerts/test-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recipient }),
    });
    const data = await res.json();
    if (data.notification) {
      setNotifications((prev) => [data.notification, ...prev]);
      setLiveBannerAlert(data.notification);
    }
  };

  const handleUpdateRole = async (userId: string, newRole: Role) => {
    const res = await fetch(`/api/rbac/users/${userId}/role`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': currentUser.id,
      },
      body: JSON.stringify({ role: newRole }),
    });
    if (res.ok) {
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)));
      fetch('/api/rbac/audit').then((r) => r.json()).then(setAuditLogs);
    } else {
      const err = await res.json();
      alert(err.error || 'Permission denied: Super Admin role required');
    }
  };

  const handleToggleUserStatus = async (userId: string) => {
    const res = await fetch(`/api/rbac/users/${userId}/status`, {
      method: 'PUT',
      headers: {
        'x-user-id': currentUser.id,
      },
    });
    if (res.ok) {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === userId ? { ...u, status: u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' } : u
        )
      );
      fetch('/api/rbac/audit').then((r) => r.json()).then(setAuditLogs);
    }
  };

  const handleAddUser = async (user: Omit<UserProfile, 'id' | 'lastActive'>) => {
    const res = await fetch('/api/rbac/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user),
    });
    const created = await res.json();
    setUsers((prev) => [...prev, created]);
    fetch('/api/rbac/audit').then((r) => r.json()).then(setAuditLogs);
  };

  const handleInjectChaos = async (type: 'traffic' | 'cpu' | 'memory' | 'error' | 'clear', durationSec: number) => {
    const res = await fetch('/api/chaos/inject', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': currentUser.id,
      },
      body: JSON.stringify({ type, durationSec }),
    });
    const data = await res.json();
    if (data.chaos) setChaosRemainingSec(data.chaos.durationRemainingSec || 0);
  };

  const unreadAlertsCount = notifications.filter((n) => !n.acknowledged).length;

  return (
    <div className="min-h-screen bg-[#070b14] text-slate-100 flex flex-col font-sans selection:bg-cyan-500 selection:text-black">
      {/* Live Alert Toast Banner */}
      {liveBannerAlert && (
        <div className="sticky top-0 z-50 bg-rose-600 text-white px-4 py-2 text-xs font-mono flex items-center justify-between shadow-2xl animate-in slide-in-from-top duration-300">
          <div className="flex items-center space-x-2">
            <ShieldAlert className="w-4 h-4 animate-bounce" />
            <span>
              <strong>[AUTOMATED EMAIL ALERT DISPATCHED]</strong> {liveBannerAlert.ruleName} breached threshold on {liveBannerAlert.serverNode} ({liveBannerAlert.metricValue} {liveBannerAlert.unit}). Email sent to {liveBannerAlert.recipient}.
            </span>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={() => handleAcknowledgeNotification(liveBannerAlert.id)}
              className="px-2 py-0.5 rounded bg-white text-rose-950 font-bold hover:bg-slate-100 transition-colors"
            >
              Acknowledge
            </button>
            <button onClick={() => setLiveBannerAlert(null)} className="text-white hover:text-slate-200">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentUser={currentUser}
        allUsers={users}
        onSwitchUser={setCurrentUser}
        selectedServer={selectedServer}
        onSelectServer={setSelectedServer}
        isLiveStreaming={isLiveStreaming}
        onToggleStreaming={() => setIsLiveStreaming(!isLiveStreaming)}
        unreadAlertsCount={unreadAlertsCount}
        onOpenChaosModal={() => setIsChaosOpen(true)}
        chaosRemainingSec={chaosRemainingSec}
        googleUser={googleUser}
        onGoogleAuthChange={setGoogleUser}
      />

      {/* Main Application Body */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'dashboard' && (
          <DashboardTab
            metrics={metrics}
            analytics={analytics}
            redisStats={redisStats}
            metricHistories={metricHistories}
            timeRange={timeRange}
            setTimeRange={setTimeRange}
            selectedServer={selectedServer}
          />
        )}

        {activeTab === 'historical' && <HistoricalTab selectedServer={selectedServer} />}

        {activeTab === 'alerts' && (
          <AlertsTab
            rules={rules}
            notifications={notifications}
            onUpdateRule={handleUpdateRule}
            onAddRule={handleAddRule}
            onDeleteRule={handleDeleteRule}
            onAcknowledge={handleAcknowledgeNotification}
            onSendTestEmail={handleSendTestEmail}
          />
        )}

        {activeTab === 'rbac' && (
          <RbacTab
            users={users}
            currentUser={currentUser}
            auditLogs={auditLogs}
            onUpdateRole={handleUpdateRole}
            onToggleStatus={handleToggleUserStatus}
            onAddUser={handleAddUser}
          />
        )}

        {activeTab === 'redis' && (
          <RedisConsoleTab
            stats={redisStats}
            onRefreshStats={() => {
              fetch('/api/redis/stats').then((r) => r.json()).then(setRedisStats);
            }}
          />
        )}

        {activeTab === 'database' && <DatabaseOptimizerTab />}

        {activeTab === 'medical' && <MedicalAuthorityTab />}
      </main>

      {/* Chaos Monkey Modal */}
      <ChaosModal
        isOpen={isChaosOpen}
        onClose={() => setIsChaosOpen(false)}
        onInject={handleInjectChaos}
        chaosRemainingSec={chaosRemainingSec}
      />

      {/* Global Status Footer */}
      <footer className="border-t border-slate-900 bg-slate-950/80 py-4 px-6 text-xs text-slate-500 font-mono flex flex-col sm:flex-row items-center justify-between gap-2">
        <div className="flex items-center space-x-3">
          <span className="flex items-center space-x-1.5 text-cyan-400">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
            <span>PulseGrid Telemetry Engine</span>
          </span>
          <span>• Node.js + Redis L1 Cache</span>
          <span>• Invariant: Permit(a) ⟺ ∀L,G,S,H: C(a) ⊆ L∩G∩S∩H ∧ E(a) ≠ ∅</span>
        </div>
        <div className="flex items-center space-x-4">
          <span>Active Role: <strong className="text-slate-300">{currentUser.role}</strong></span>
          <span>Administrator: <strong className="text-cyan-400">trustsmotion8@gmail.com</strong></span>
        </div>
      </footer>
    </div>
  );
}
