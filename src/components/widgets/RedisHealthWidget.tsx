import React from 'react';
import { RedisStats, WidgetConfig } from '../../types/dashboard.js';
import { Database, Zap, Layers, RefreshCw, KeyRound, Radio } from 'lucide-react';

interface RedisHealthWidgetProps {
  stats: RedisStats;
  config: WidgetConfig;
}

export const RedisHealthWidget: React.FC<RedisHealthWidgetProps> = ({ stats, config }) => {
  return (
    <div className="flex flex-col space-y-3 font-mono">
      {/* Top Banner */}
      <div className="flex items-center justify-between p-2 rounded-lg bg-red-950/20 border border-red-500/20">
        <div className="flex items-center space-x-2">
          <div className="p-1.5 rounded bg-red-500/20 text-red-400">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-red-200">Redis In-Memory L1 Cache</div>
            <div className="text-[10px] text-slate-400">Low-Latency Ring Buffers & Pub/Sub</div>
          </div>
        </div>

        <div className="flex items-center space-x-1.5 text-xs text-emerald-400 font-semibold">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <span>CONNECTED</span>
        </div>
      </div>

      {/* Grid of Key Metrics */}
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="p-2 rounded bg-slate-800/40 border border-slate-800">
          <span className="text-[10px] uppercase text-slate-500 font-bold">Throughput (Ops/sec)</span>
          <div className="text-lg font-bold text-cyan-400 mt-0.5">{stats.opsPerSecond} ops/s</div>
          <div className="text-[10px] text-slate-400">Instantaneous ops</div>
        </div>

        <div className="p-2 rounded bg-slate-800/40 border border-slate-800">
          <span className="text-[10px] uppercase text-slate-500 font-bold">Cache Hit Ratio</span>
          <div className="text-lg font-bold text-emerald-400 mt-0.5">{stats.cacheHitRatioPercent}%</div>
          <div className="text-[10px] text-slate-400">Hits: {stats.hitsCount} / Miss: {stats.missesCount}</div>
        </div>

        <div className="p-2 rounded bg-slate-800/40 border border-slate-800">
          <span className="text-[10px] uppercase text-slate-500 font-bold">Memory Allocated</span>
          <div className="text-lg font-bold text-purple-400 mt-0.5">{stats.usedMemoryHuman}</div>
          <div className="text-[10px] text-slate-400">Max limit: 64MB</div>
        </div>

        <div className="p-2 rounded bg-slate-800/40 border border-slate-800">
          <span className="text-[10px] uppercase text-slate-500 font-bold">Total Keyspace</span>
          <div className="text-lg font-bold text-amber-400 mt-0.5">{stats.totalKeys} keys</div>
          <div className="text-[10px] text-slate-400">Pub/Sub: {stats.pubSubChannels} active</div>
        </div>
      </div>

      {/* Keyspace Status Footer */}
      <div className="text-[10px] text-slate-400 flex items-center justify-between border-t border-slate-800 pt-2">
        <span>Uptime: {Math.floor(stats.uptimeSeconds / 60)} mins</span>
        <span>Evictions: {stats.evictedKeys}</span>
        <span>Version: {stats.version}</span>
      </div>
    </div>
  );
};
