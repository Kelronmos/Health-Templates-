import { EventEmitter } from 'events';
import { RedisStats } from '../types/dashboard.js';

interface KeyEntry {
  value: any;
  type: 'string' | 'hash' | 'list' | 'zset';
  expiresAt: number | null;
  createdAt: number;
}

export class InMemoryRedisStore extends EventEmitter {
  private store: Map<string, KeyEntry> = new Map();
  private hits: number = 2410;
  private misses: number = 42;
  private opsCounter: number = 0;
  private opsPerSec: number = 148;
  private startTime: number = Date.now();
  private evictedCount: number = 0;
  private maxMemoryBytes: number = 64 * 1024 * 1024; // 64MB limit
  private opsMeasurementTimer: NodeJS.Timeout | null = null;

  constructor() {
    super();
    this.opsMeasurementTimer = setInterval(() => {
      this.opsPerSec = Math.max(12, this.opsCounter);
      this.opsCounter = 0;
      this.cleanExpiredKeys();
    }, 1000);
  }

  private cleanExpiredKeys() {
    const now = Date.now();
    for (const [key, entry] of this.store.entries()) {
      if (entry.expiresAt && entry.expiresAt <= now) {
        this.store.delete(key);
      }
    }
  }

  // --- String operations ---
  public get(key: string): string | null {
    this.opsCounter++;
    const entry = this.store.get(key);
    if (!entry || (entry.expiresAt && entry.expiresAt <= Date.now())) {
      this.misses++;
      return null;
    }
    this.hits++;
    return typeof entry.value === 'string' ? entry.value : JSON.stringify(entry.value);
  }

  public set(key: string, value: string | object, ttlSeconds?: number): 'OK' {
    this.opsCounter++;
    const strVal = typeof value === 'object' ? JSON.stringify(value) : String(value);
    const expiresAt = ttlSeconds ? Date.now() + ttlSeconds * 1000 : null;
    this.store.set(key, {
      value: strVal,
      type: 'string',
      expiresAt,
      createdAt: Date.now(),
    });
    return 'OK';
  }

  public incr(key: string, amount: number = 1): number {
    this.opsCounter++;
    const current = this.get(key);
    const num = current ? Number(current) || 0 : 0;
    const newVal = num + amount;
    this.set(key, String(newVal));
    return newVal;
  }

  // --- List operations (used for circular metric telemetry buffers) ---
  public lpush(key: string, ...values: string[]): number {
    this.opsCounter++;
    let entry = this.store.get(key);
    if (!entry || entry.type !== 'list') {
      entry = { value: [], type: 'list', expiresAt: null, createdAt: Date.now() };
      this.store.set(key, entry);
    }
    entry.value.unshift(...values);
    return entry.value.length;
  }

  public rpush(key: string, ...values: string[]): number {
    this.opsCounter++;
    let entry = this.store.get(key);
    if (!entry || entry.type !== 'list') {
      entry = { value: [], type: 'list', expiresAt: null, createdAt: Date.now() };
      this.store.set(key, entry);
    }
    entry.value.push(...values);
    return entry.value.length;
  }

  public lrange(key: string, start: number, stop: number): string[] {
    this.opsCounter++;
    const entry = this.store.get(key);
    if (!entry || entry.type !== 'list') {
      this.misses++;
      return [];
    }
    this.hits++;
    const list: string[] = entry.value;
    const len = list.length;
    let s = start < 0 ? Math.max(0, len + start) : Math.min(start, len);
    let e = stop < 0 ? Math.max(0, len + stop + 1) : Math.min(stop + 1, len);
    return list.slice(s, e);
  }

  public ltrim(key: string, start: number, stop: number): 'OK' {
    this.opsCounter++;
    const entry = this.store.get(key);
    if (entry && entry.type === 'list') {
      const list: string[] = entry.value;
      const len = list.length;
      let s = start < 0 ? Math.max(0, len + start) : Math.min(start, len);
      let e = stop < 0 ? Math.max(0, len + stop + 1) : Math.min(stop + 1, len);
      entry.value = list.slice(s, e);
    }
    return 'OK';
  }

  public llen(key: string): number {
    this.opsCounter++;
    const entry = this.store.get(key);
    if (!entry || entry.type !== 'list') return 0;
    return entry.value.length;
  }

  // --- Hash operations ---
  public hset(key: string, field: string, value: string): number {
    this.opsCounter++;
    let entry = this.store.get(key);
    if (!entry || entry.type !== 'hash') {
      entry = { value: new Map<string, string>(), type: 'hash', expiresAt: null, createdAt: Date.now() };
      this.store.set(key, entry);
    }
    const map = entry.value as Map<string, string>;
    const isNew = !map.has(field);
    map.set(field, value);
    return isNew ? 1 : 0;
  }

  public hget(key: string, field: string): string | null {
    this.opsCounter++;
    const entry = this.store.get(key);
    if (!entry || entry.type !== 'hash') {
      this.misses++;
      return null;
    }
    const map = entry.value as Map<string, string>;
    if (!map.has(field)) {
      this.misses++;
      return null;
    }
    this.hits++;
    return map.get(field) || null;
  }

  public hgetall(key: string): Record<string, string> {
    this.opsCounter++;
    const entry = this.store.get(key);
    if (!entry || entry.type !== 'hash') {
      this.misses++;
      return {};
    }
    this.hits++;
    const map = entry.value as Map<string, string>;
    const obj: Record<string, string> = {};
    for (const [k, v] of map.entries()) {
      obj[k] = v;
    }
    return obj;
  }

  // --- Sorted Set operations (for timestamp indexed time-series queries) ---
  public zadd(key: string, score: number, member: string): number {
    this.opsCounter++;
    let entry = this.store.get(key);
    if (!entry || entry.type !== 'zset') {
      entry = { value: [] as { score: number; member: string }[], type: 'zset', expiresAt: null, createdAt: Date.now() };
      this.store.set(key, entry);
    }
    const arr = entry.value as { score: number; member: string }[];
    const idx = arr.findIndex((item) => item.member === member);
    if (idx !== -1) {
      arr[idx].score = score;
      arr.sort((a, b) => a.score - b.score);
      return 0;
    }
    arr.push({ score, member });
    arr.sort((a, b) => a.score - b.score);
    return 1;
  }

  public zrangebyscore(key: string, min: number, max: number): string[] {
    this.opsCounter++;
    const entry = this.store.get(key);
    if (!entry || entry.type !== 'zset') {
      this.misses++;
      return [];
    }
    this.hits++;
    const arr = entry.value as { score: number; member: string }[];
    return arr.filter((item) => item.score >= min && item.score <= max).map((item) => item.member);
  }

  // --- Pub/Sub ---
  public publish(channel: string, message: string): number {
    this.opsCounter++;
    this.emit(channel, message);
    return this.listenerCount(channel);
  }

  // --- Key management ---
  public keys(pattern: string = '*'): string[] {
    this.opsCounter++;
    this.cleanExpiredKeys();
    const allKeys = Array.from(this.store.keys());
    if (pattern === '*' || !pattern) return allKeys;
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
    return allKeys.filter((k) => regex.test(k));
  }

  public del(key: string): number {
    this.opsCounter++;
    return this.store.delete(key) ? 1 : 0;
  }

  public flushdb(): 'OK' {
    this.opsCounter++;
    this.store.clear();
    return 'OK';
  }

  public executeRawCommand(cmdStr: string): { success: boolean; result: any; latencyMs: number } {
    const start = performance.now();
    const parts = cmdStr.trim().split(/\s+/);
    const cmd = (parts[0] || '').toUpperCase();
    const args = parts.slice(1);

    try {
      let result: any;
      switch (cmd) {
        case 'PING':
          result = args[0] || 'PONG';
          break;
        case 'GET':
          result = this.get(args[0]);
          break;
        case 'SET':
          result = this.set(args[0], args[1], args[2] ? Number(args[2]) : undefined);
          break;
        case 'KEYS':
          result = this.keys(args[0] || '*');
          break;
        case 'LRANGE':
          result = this.lrange(args[0], Number(args[1] || 0), Number(args[2] || -1));
          break;
        case 'LLEN':
          result = this.llen(args[0]);
          break;
        case 'HGETALL':
          result = this.hgetall(args[0]);
          break;
        case 'HSET':
          result = this.hset(args[0], args[1], args[2]);
          break;
        case 'DEL':
          result = this.del(args[0]);
          break;
        case 'FLUSHDB':
          result = this.flushdb();
          break;
        case 'INFO':
          result = this.getInfoString();
          break;
        case 'DBSIZE':
          result = this.store.size;
          break;
        default:
          throw new Error(`ERR unknown command '${cmd}'`);
      }
      const latencyMs = Number((performance.now() - start).toFixed(3));
      return { success: true, result, latencyMs };
    } catch (err: any) {
      const latencyMs = Number((performance.now() - start).toFixed(3));
      return { success: false, result: err.message, latencyMs };
    }
  }

  public getStats(): RedisStats {
    let approxBytes = 1024 * 1024 * 1.8; // base overhead
    for (const [k, v] of this.store.entries()) {
      approxBytes += k.length * 2 + 64;
      if (typeof v.value === 'string') {
        approxBytes += v.value.length * 2;
      } else if (Array.isArray(v.value)) {
        approxBytes += v.value.length * 128;
      } else if (v.value instanceof Map) {
        approxBytes += v.value.size * 96;
      }
    }

    const totalQueries = this.hits + this.misses;
    const hitRatio = totalQueries > 0 ? (this.hits / totalQueries) * 100 : 98.4;
    const uptime = Math.floor((Date.now() - this.startTime) / 1000);

    return {
      connected: true,
      version: '7.2.4-PulseGrid',
      uptimeSeconds: uptime,
      usedMemoryBytes: approxBytes,
      usedMemoryHuman: `${(approxBytes / (1024 * 1024)).toFixed(2)}M`,
      totalKeys: this.store.size,
      opsPerSecond: this.opsPerSec,
      cacheHitRatioPercent: Number(hitRatio.toFixed(1)),
      hitsCount: this.hits,
      missesCount: this.misses,
      pubSubChannels: 4,
      evictedKeys: this.evictedCount,
      keyspace: [
        {
          db: 'db0',
          keys: this.store.size,
          expires: Math.floor(this.store.size * 0.4),
          avgTtlMs: 58000,
        },
      ],
    };
  }

  private getInfoString(): string {
    const s = this.getStats();
    return `# Server
redis_version:${s.version}
uptime_in_seconds:${s.uptimeSeconds}

# Clients
connected_clients:1

# Memory
used_memory:${s.usedMemoryBytes}
used_memory_human:${s.usedMemoryHuman}
maxmemory:${this.maxMemoryBytes}

# Stats
total_connections_received:42
instantaneous_ops_per_sec:${s.opsPerSecond}
keyspace_hits:${s.hitsCount}
keyspace_misses:${s.missesCount}
cache_hit_ratio:${s.cacheHitRatioPercent}%

# Keyspace
db0:keys=${s.totalKeys},expires=${Math.floor(s.totalKeys * 0.35)}`;
  }
}

export const redis = new InMemoryRedisStore();
