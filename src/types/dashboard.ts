export type Role = 'SUPER_ADMIN' | 'DEVOPS_ENGINEER' | 'DATA_ANALYST' | 'VIEWER';

export type Permission =
  | 'metrics:read'
  | 'metrics:export'
  | 'widgets:customize'
  | 'alerts:read'
  | 'alerts:write'
  | 'server:control'
  | 'users:manage'
  | 'database:optimize'
  | 'audit:read';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatar: string;
  department: string;
  status: 'ACTIVE' | 'SUSPENDED';
  lastActive: string;
  customPermissions?: Permission[];
}

export interface AuditLog {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  userRole: Role;
  action: string;
  resource: string;
  status: 'SUCCESS' | 'DENIED' | 'FAILED';
  details?: Record<string, any>;
  ipAddress: string;
}

export interface ServerMetrics {
  timestamp: number;
  cpu: {
    usagePercent: number;
    cores: number[];
    loadAvg: [number, number, number]; // 1m, 5m, 15m
    processes: number;
    temperatureC: number;
  };
  memory: {
    heapUsedMB: number;
    heapTotalMB: number;
    rssMB: number;
    externalMB: number;
    systemTotalMB: number;
    systemFreeMB: number;
    usagePercent: number;
  };
  network: {
    requestsPerSec: number;
    trafficBytesIn: number;
    trafficBytesOut: number;
    activeConnections: number;
    trafficSpikeDetected: boolean;
    spikeAnomalyScore: number; // 0-100
  };
  http: {
    latencyP50: number;
    latencyP95: number;
    latencyP99: number;
    status2xx: number;
    status4xx: number;
    status5xx: number;
    errorRatePercent: number;
  };
  eventLoop: {
    lagMs: number;
    utilizationPercent: number;
  };
  disk: {
    readBytesSec: number;
    writeBytesSec: number;
    diskUsagePercent: number;
  };
}

export interface UserAnalytics {
  activeUsersNow: number;
  totalSessionsToday: number;
  bounceRatePercent: number;
  avgSessionDurationSec: number;
  topEndpoints: {
    path: string;
    callsPerSec: number;
    latencyMs: number;
    errorRate: number;
  }[];
  geoTraffic: {
    country: string;
    code: string;
    requests: number;
    percentage: number;
  }[];
  devices: {
    type: string;
    percentage: number;
  }[];
  browsers: {
    name: string;
    percentage: number;
  }[];
}

export interface RedisStats {
  connected: boolean;
  version: string;
  uptimeSeconds: number;
  usedMemoryBytes: number;
  usedMemoryHuman: string;
  totalKeys: number;
  opsPerSecond: number;
  cacheHitRatioPercent: number;
  hitsCount: number;
  missesCount: number;
  pubSubChannels: number;
  evictedKeys: number;
  keyspace: {
    db: string;
    keys: number;
    expires: number;
    avgTtlMs: number;
  }[];
}

export interface AlertRule {
  id: string;
  name: string;
  metric: 'cpu' | 'memory' | 'traffic' | 'errorRate' | 'latency' | 'disk';
  condition: '>' | '<' | '>=';
  threshold: number;
  unit: string;
  durationSeconds: number;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  enabled: boolean;
  recipientEmails: string[];
  cooldownMinutes: number;
  lastTriggered?: string;
  status: 'OK' | 'TRIGGERED' | 'COOLDOWN';
}

export interface EmailNotification {
  id: string;
  ruleId: string;
  ruleName: string;
  recipient: string;
  subject: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  timestamp: string;
  metricValue: number;
  threshold: number;
  unit: string;
  serverNode: string;
  htmlBody: string;
  status: 'SENT' | 'SIMULATED' | 'FAILED';
  acknowledged: boolean;
  messageId?: string;
  previewUrl?: string;
  mailerType?: string;
}

export type WidgetType =
  | 'cpu'
  | 'memory'
  | 'traffic'
  | 'userAnalytics'
  | 'redisHealth'
  | 'latency'
  | 'errorRate'
  | 'diskIo';

export type ChartType = 'spline' | 'bar' | 'gauge' | 'sparkline' | 'step';
export type WidgetSize = '1x1' | '2x1' | '2x2';

export interface WidgetConfig {
  id: string;
  type: WidgetType;
  title: string;
  size: WidgetSize;
  chartType: ChartType;
  visible: boolean;
  refreshIntervalMs: number;
  warningThreshold?: number;
  criticalThreshold?: number;
  colorScheme: 'cyan' | 'purple' | 'emerald' | 'amber' | 'rose';
  order: number;
}

export interface HistoricalQueryPlan {
  query: string;
  timeRange: string;
  totalRowsScanned: number;
  rowsReturned: number;
  executionTimeMs: number;
  cacheHit: boolean;
  scanMethod: 'SEQ_SCAN' | 'INDEX_SCAN' | 'BRIN_INDEX_SCAN' | 'REDIS_CACHE_HIT';
  indexUsed?: string;
  downsampled: boolean;
  speedupMultiplier?: number;
  costEstimate: {
    startupCost: number;
    totalCost: number;
  };
}

export interface MetricDataPoint {
  timestamp: number;
  value: number;
  metric: string;
  server: string;
}
