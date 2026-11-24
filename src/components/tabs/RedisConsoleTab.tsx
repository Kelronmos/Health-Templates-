import React, { useState } from 'react';
import { RedisStats } from '../../types/dashboard.js';
import {
  Database,
  KeyRound,
  Play,
  Radio,
  RefreshCw,
  Terminal,
  Trash2,
  Zap,
  Activity,
  Layers,
} from 'lucide-react';

interface RedisConsoleTabProps {
  stats: RedisStats;
  onRefreshStats: () => void;
}

export const RedisConsoleTab: React.FC<RedisConsoleTabProps> = ({ stats, onRefreshStats }) => {
  const [commandInput, setCommandInput] = useState('INFO');
  const [terminalHistory, setTerminalHistory] = useState<
    Array<{ cmd: string; output: string; success: boolean; latencyMs: number }>
  >([
    {
      cmd: 'INFO',
      output: `# Server\nredis_version:7.2.4-PulseGrid\nuptime_in_seconds:3840\n\n# Clients\nconnected_clients:1\n\n# Memory\nused_memory:2411840 (2.30M)\nmaxmemory:67108864 (64M)\n\n# Stats\ninstantaneous_ops_per_sec:148\nkeyspace_hits:2410\nkeyspace_misses:42\ncache_hit_ratio:98.4%\n\n# Keyspace\ndb0:keys=18,expires=6`,
      success: true,
      latencyMs: 0.12,
    },
  ]);
  const [isExecuting, setIsExecuting] = useState(false);

  const executeCommand = async (cmdToRun?: string) => {
    const cmd = (cmdToRun || commandInput).trim();
    if (!cmd) return;

    setIsExecuting(true);
    try {
      const res = await fetch('/api/redis/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: cmd }),
      });
      const data = await res.json();

      let formattedOutput = '';
      if (typeof data.result === 'object') {
        formattedOutput = JSON.stringify(data.result, null, 2);
      } else {
        formattedOutput = String(data.result);
      }

      setTerminalHistory((prev) => [
        ...prev,
        {
          cmd,
          output: formattedOutput,
          success: data.success,
          latencyMs: data.latencyMs || 0.15,
        },
      ]);
      setCommandInput('');
      onRefreshStats();
    } catch (err: any) {
      setTerminalHistory((prev) => [
        ...prev,
        {
          cmd,
          output: `ERR: ${err.message}`,
          success: false,
          latencyMs: 0.2,
        },
      ]);
    } finally {
      setIsExecuting(false);
    }
  };

  const quickCommands = [
    'PING',
    'INFO',
    'KEYS *',
    'LLEN metrics:stream:cpu',
    'LRANGE metrics:stream:cpu 0 4',
    'DBSIZE',
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-red-950/40 border border-slate-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <div className="p-2 rounded-xl bg-red-500/20 text-red-400">
              <Zap className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-100">Redis In-Memory Low-Latency Performance Tier</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            High-throughput in-memory data store executing sub-millisecond circular telemetry buffers, Pub/Sub event broadcast, and continuous cache downsampling for instant analytical queries.
          </p>
        </div>

        <button
          onClick={onRefreshStats}
          className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Stats</span>
        </button>
      </div>

      {/* Redis Performance Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 font-mono">
          <div className="flex items-center justify-between text-slate-500 text-[10px] uppercase font-bold">
            <span>Throughput Rate</span>
            <Activity className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="text-2xl font-bold text-cyan-400 mt-1">{stats.opsPerSecond}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">instantaneous ops/sec</div>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 font-mono">
          <div className="flex items-center justify-between text-slate-500 text-[10px] uppercase font-bold">
            <span>Cache Hit Ratio</span>
            <Zap className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">{stats.cacheHitRatioPercent}%</div>
          <div className="text-[10px] text-slate-400 mt-0.5">Hits: {stats.hitsCount} / Miss: {stats.missesCount}</div>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 font-mono">
          <div className="flex items-center justify-between text-slate-500 text-[10px] uppercase font-bold">
            <span>Memory Allocated</span>
            <Database className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-2xl font-bold text-purple-400 mt-1">{stats.usedMemoryHuman}</div>
          <div className="text-[10px] text-slate-400 mt-0.5">Max limit: 64MB LRU</div>
        </div>

        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 font-mono">
          <div className="flex items-center justify-between text-slate-500 text-[10px] uppercase font-bold">
            <span>Active Keyspace</span>
            <KeyRound className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-400 mt-1">{stats.totalKeys} keys</div>
          <div className="text-[10px] text-slate-400 mt-0.5">Pub/Sub: {stats.pubSubChannels} active channels</div>
        </div>
      </div>

      {/* Interactive Redis Terminal */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-800 gap-2">
          <div className="flex items-center space-x-2">
            <Terminal className="w-4 h-4 text-red-400" />
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider font-mono">
              Interactive Redis Command Console
            </h3>
          </div>
          <div className="flex items-center space-x-1.5 text-xs text-slate-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-mono">pulsegrid-redis:6379 &gt;</span>
          </div>
        </div>

        {/* Quick Diagnostic Macro Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
          <span className="text-slate-500 mr-1">Quick Macros:</span>
          {quickCommands.map((q) => (
            <button
              key={q}
              onClick={() => executeCommand(q)}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 transition-colors"
            >
              {q}
            </button>
          ))}
          <button
            onClick={() => setTerminalHistory([])}
            className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 transition-colors ml-auto"
          >
            Clear Screen
          </button>
        </div>

        {/* Terminal Screen */}
        <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 font-mono text-xs min-h-[280px] max-h-[420px] overflow-y-auto space-y-3">
          {terminalHistory.map((item, idx) => (
            <div key={idx} className="space-y-1">
              <div className="flex items-center justify-between text-slate-400">
                <div className="flex items-center space-x-2">
                  <span className="text-red-400 font-bold">127.0.0.1:6379&gt;</span>
                  <span className="text-slate-100 font-semibold">{item.cmd}</span>
                </div>
                <span className="text-[10px] text-slate-500">{item.latencyMs} ms</span>
              </div>
              <pre
                className={`p-2.5 rounded-lg whitespace-pre-wrap leading-relaxed ${
                  item.success ? 'bg-slate-900/60 text-slate-200' : 'bg-rose-950/30 text-rose-300 border border-rose-500/30'
                }`}
              >
                {item.output}
              </pre>
            </div>
          ))}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            executeCommand();
          }}
          className="flex items-center space-x-2"
        >
          <div className="relative flex-1">
            <span className="absolute left-3 top-2.5 text-red-400 font-mono font-bold text-xs">
              &gt;
            </span>
            <input
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              placeholder="Type Redis command, e.g. GET metrics:stream:cpu, HGETALL, PING..."
              className="w-full pl-7 pr-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-100 font-mono text-xs focus:outline-none focus:border-red-500 font-medium"
            />
          </div>

          <button
            type="submit"
            disabled={isExecuting}
            className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold font-mono transition-all shadow-md shadow-red-950/50"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{isExecuting ? 'Running...' : 'Execute'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
