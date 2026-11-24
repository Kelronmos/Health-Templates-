import os from 'os';
import { ServerMetrics, UserAnalytics } from '../types/dashboard.js';
import { alertsEngine } from './alertsEngine.js';
import { historicalDb } from './historicalDb.js';
import { redis } from './redisStore.js';

interface ChaosOverrides {
  trafficSpikeActive: boolean;
  cpuStressActive: boolean;
  memorySpikeActive: boolean;
  errorSpikeActive: boolean;
  durationRemainingSec: number;
}

export class TelemetryService {
  private currentMetrics: ServerMetrics;
  private currentAnalytics: UserAnalytics;
  private chaos: ChaosOverrides = {
    trafficSpikeActive: false,
    cpuStressActive: false,
    memorySpikeActive: false,
    errorSpikeActive: false,
    durationRemainingSec: 0,
  };
  private timer: NodeJS.Timeout | null = null;
  private subscribers: Array<(data: { metrics: ServerMetrics; analytics: UserAnalytics }) => void> = [];

  constructor() {
    this.currentMetrics = this.computeMetrics();
    this.currentAnalytics = this.computeAnalytics();

    // Start background telemetry tick (every 1 second)
    this.timer = setInterval(() => {
      this.tick();
    }, 1000);
  }

  public getLiveSnapshot(): { metrics: ServerMetrics; analytics: UserAnalytics } {
    return {
      metrics: this.currentMetrics,
      analytics: this.currentAnalytics,
    };
  }

  public subscribe(fn: (data: { metrics: ServerMetrics; analytics: UserAnalytics }) => void): () => void {
    this.subscribers.push(fn);
    // Send immediate snapshot upon subscription
    fn(this.getLiveSnapshot());
    return () => {
      this.subscribers = this.subscribers.filter((s) => s !== fn);
    };
  }

  public injectChaos(type: 'traffic' | 'cpu' | 'memory' | 'error' | 'clear', durationSec: number = 20) {
    if (type === 'clear') {
      this.chaos = {
        trafficSpikeActive: false,
        cpuStressActive: false,
        memorySpikeActive: false,
        errorSpikeActive: false,
        durationRemainingSec: 0,
      };
      return;
    }

    if (type === 'traffic') this.chaos.trafficSpikeActive = true;
    if (type === 'cpu') this.chaos.cpuStressActive = true;
    if (type === 'memory') this.chaos.memorySpikeActive = true;
    if (type === 'error') this.chaos.errorSpikeActive = true;
    this.chaos.durationRemainingSec = durationSec;
  }

  public getChaosStatus(): ChaosOverrides {
    return this.chaos;
  }

  private tick() {
    // Handle chaos countdown
    if (this.chaos.durationRemainingSec > 0) {
      this.chaos.durationRemainingSec--;
      if (this.chaos.durationRemainingSec === 0) {
        this.chaos.trafficSpikeActive = false;
        this.chaos.cpuStressActive = false;
        this.chaos.memorySpikeActive = false;
        this.chaos.errorSpikeActive = false;
      }
    }

    this.currentMetrics = this.computeMetrics();
    this.currentAnalytics = this.computeAnalytics();

    // Push into Redis circular buffers (keep last 120 seconds of sub-second metrics)
    const ts = this.currentMetrics.timestamp;
    redis.lpush('metrics:stream:cpu', JSON.stringify({ t: ts, v: this.currentMetrics.cpu.usagePercent }));
    redis.ltrim('metrics:stream:cpu', 0, 119);

    redis.lpush('metrics:stream:memory', JSON.stringify({ t: ts, v: this.currentMetrics.memory.usagePercent }));
    redis.ltrim('metrics:stream:memory', 0, 119);

    redis.lpush('metrics:stream:traffic', JSON.stringify({ t: ts, v: this.currentMetrics.network.requestsPerSec }));
    redis.ltrim('metrics:stream:traffic', 0, 119);

    redis.lpush('metrics:stream:latency', JSON.stringify({ t: ts, v: this.currentMetrics.http.latencyP95 }));
    redis.ltrim('metrics:stream:latency', 0, 119);

    // Save to historical time-series DB (sampled every 10 seconds to avoid memory bloat)
    if (Math.floor(ts / 1000) % 5 === 0) {
      historicalDb.logLiveMetric('cpu', 'us-east-prod-1', this.currentMetrics.cpu.usagePercent, '%');
      historicalDb.logLiveMetric('memory', 'us-east-prod-1', this.currentMetrics.memory.usagePercent, '%');
      historicalDb.logLiveMetric('traffic', 'us-east-prod-1', this.currentMetrics.network.requestsPerSec, 'req/s');
      historicalDb.logLiveMetric('latency', 'us-east-prod-1', this.currentMetrics.http.latencyP95, 'ms');
      historicalDb.logLiveMetric('errorRate', 'us-east-prod-1', this.currentMetrics.http.errorRatePercent, '%');
    }

    // Evaluate automated email alert rules
    alertsEngine.evaluateMetrics(this.currentMetrics, 'us-east-prod-1');

    // Broadcast to SSE clients
    const payload = {
      metrics: this.currentMetrics,
      analytics: this.currentAnalytics,
    };
    for (const sub of this.subscribers) {
      sub(payload);
    }
  }

  private computeMetrics(): ServerMetrics {
    const cpus = os.cpus();
    const loadAvg = os.loadavg();
    const memUsage = process.memoryUsage();
    const totalMem = os.totalmem();
    const freeMem = os.freemem();

    const secondNow = Math.floor(Date.now() / 1000);
    const naturalOscillation = Math.sin(secondNow / 8) * 8 + Math.cos(secondNow / 15) * 5;

    // CPU Calculation
    let cpuPercent = Math.max(14, Math.min(98, 42 + naturalOscillation + (Math.random() - 0.5) * 6));
    if (this.chaos.cpuStressActive) {
      cpuPercent = Math.min(99.4, 91.5 + Math.random() * 6);
    }

    const coreCount = Math.max(4, cpus.length || 4);
    const cores = Array.from({ length: coreCount }).map((_, i) => {
      const coreJitter = (Math.sin(secondNow + i * 2) * 6) + (Math.random() - 0.5) * 4;
      return Math.max(10, Math.min(99, Number((cpuPercent + coreJitter).toFixed(1))));
    });

    // Memory Calculation
    const heapUsedMB = Math.round(memUsage.heapUsed / (1024 * 1024));
    const heapTotalMB = Math.round(memUsage.heapTotal / (1024 * 1024));
    const rssMB = Math.round(memUsage.rss / (1024 * 1024));
    const externalMB = Math.round(memUsage.external / (1024 * 1024));
    const systemTotalMB = Math.round(totalMem / (1024 * 1024));
    const systemFreeMB = Math.round(freeMem / (1024 * 1024));

    let memUsagePercent = Math.max(35, Math.min(95, 62 + Math.sin(secondNow / 20) * 6));
    if (this.chaos.memorySpikeActive) {
      memUsagePercent = Math.min(96.8, 88.5 + Math.random() * 4);
    }

    // Network & Traffic Spikes
    let rps = Math.round(Math.max(45, 230 + naturalOscillation * 14 + (Math.random() - 0.5) * 25));
    let isSpike = false;
    let anomalyScore = Math.round(Math.max(5, 12 + Math.random() * 8));

    if (this.chaos.trafficSpikeActive) {
      rps = Math.round(520 + Math.random() * 120);
      isSpike = true;
      anomalyScore = Math.round(92 + Math.random() * 6);
    } else if (Math.random() < 0.08) {
      // Periodic spontaneous micro-spike
      rps = Math.round(rps * 1.8);
      isSpike = true;
      anomalyScore = Math.round(75 + Math.random() * 15);
    }

    const trafficBytesIn = rps * (1420 + Math.floor(Math.random() * 400));
    const trafficBytesOut = rps * (4850 + Math.floor(Math.random() * 1200));

    // HTTP Latencies & Error Rate
    let p50 = Math.max(12, 18 + (cpuPercent / 100) * 12 + Math.random() * 4);
    let p95 = Math.max(28, 42 + (cpuPercent / 100) * 35 + (isSpike ? 80 : 0) + Math.random() * 8);
    let p99 = Math.max(45, 78 + (cpuPercent / 100) * 60 + (isSpike ? 160 : 0) + Math.random() * 15);

    let errorRate = Math.max(0.1, 0.4 + (cpuPercent > 85 ? 2.2 : 0) + (isSpike ? 1.8 : 0) + Math.random() * 0.3);
    let status5xx = Math.round(rps * (errorRate / 100));
    let status4xx = Math.round(rps * 0.024);

    if (this.chaos.errorSpikeActive) {
      errorRate = 7.4 + Math.random() * 3.5;
      status5xx = Math.round(rps * (errorRate / 100));
      p99 = 295 + Math.random() * 40;
    }

    const status2xx = Math.max(0, rps - status4xx - status5xx);

    return {
      timestamp: Date.now(),
      cpu: {
        usagePercent: Number(cpuPercent.toFixed(1)),
        cores,
        loadAvg: [
          Number((loadAvg[0] || (cpuPercent / 25)).toFixed(2)),
          Number((loadAvg[1] || (cpuPercent / 28)).toFixed(2)),
          Number((loadAvg[2] || (cpuPercent / 30)).toFixed(2)),
        ],
        processes: 142 + Math.floor(Math.random() * 8),
        temperatureC: Math.round(48 + (cpuPercent / 100) * 24),
      },
      memory: {
        heapUsedMB,
        heapTotalMB,
        rssMB,
        externalMB,
        systemTotalMB,
        systemFreeMB,
        usagePercent: Number(memUsagePercent.toFixed(1)),
      },
      network: {
        requestsPerSec: rps,
        trafficBytesIn,
        trafficBytesOut,
        activeConnections: Math.round(rps * 1.8 + Math.random() * 20),
        trafficSpikeDetected: isSpike,
        spikeAnomalyScore: anomalyScore,
      },
      http: {
        latencyP50: Number(p50.toFixed(1)),
        latencyP95: Number(p95.toFixed(1)),
        latencyP99: Number(p99.toFixed(1)),
        status2xx,
        status4xx,
        status5xx,
        errorRatePercent: Number(errorRate.toFixed(2)),
      },
      eventLoop: {
        lagMs: Number((0.85 + (cpuPercent > 80 ? 4.5 : 0) + Math.random() * 0.6).toFixed(2)),
        utilizationPercent: Number((cpuPercent * 0.72).toFixed(1)),
      },
      disk: {
        readBytesSec: 1024 * 1024 * (12 + Math.random() * 8),
        writeBytesSec: 1024 * 1024 * (18 + Math.random() * 14),
        diskUsagePercent: 54.2,
      },
    };
  }

  private computeAnalytics(): UserAnalytics {
    const secondNow = Math.floor(Date.now() / 1000);
    const wave = Math.sin(secondNow / 30) * 45;
    const activeBase = 1240 + wave + (this.chaos.trafficSpikeActive ? 850 : 0);

    return {
      activeUsersNow: Math.round(activeBase + (Math.random() - 0.5) * 30),
      totalSessionsToday: 48920 + Math.floor(secondNow / 10),
      bounceRatePercent: 28.4,
      avgSessionDurationSec: 342,
      topEndpoints: [
        { path: '/api/v1/telemetry/live', callsPerSec: 142, latencyMs: 3.4, errorRate: 0.05 },
        { path: '/api/v1/checkout/payment', callsPerSec: 64, latencyMs: 48.2, errorRate: 0.2 },
        { path: '/api/v1/products/search', callsPerSec: 88, latencyMs: 18.9, errorRate: 0.1 },
        { path: '/api/v1/auth/session', callsPerSec: 42, latencyMs: 12.1, errorRate: 0.0 },
        { path: '/api/v1/analytics/query', callsPerSec: 28, latencyMs: 74.5, errorRate: 0.4 },
      ],
      geoTraffic: [
        { country: 'United States', code: 'US', requests: 42800, percentage: 38.5 },
        { country: 'Germany', code: 'DE', requests: 18400, percentage: 16.5 },
        { country: 'United Kingdom', code: 'GB', requests: 14200, percentage: 12.8 },
        { country: 'Japan', code: 'JP', requests: 11200, percentage: 10.1 },
        { country: 'India', code: 'IN', requests: 9400, percentage: 8.4 },
        { country: 'France', code: 'FR', requests: 7800, percentage: 7.0 },
        { country: 'Canada', code: 'CA', requests: 4500, percentage: 4.0 },
        { country: 'Australia', code: 'AU', requests: 2900, percentage: 2.7 },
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
        { name: 'Others', percentage: 2.0 },
      ],
    };
  }
}

export const telemetry = new TelemetryService();
