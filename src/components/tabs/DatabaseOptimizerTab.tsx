import React, { useEffect, useState } from 'react';
import {
  BarChart2,
  CheckCircle,
  Database,
  Layers,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  Zap,
} from 'lucide-react';

interface BenchmarkMethod {
  method: string;
  description: string;
  executionTimeMs: number;
  rowsScanned: number;
  cost: number;
  speedup: string;
  badge: string;
  badgeColor: string;
}

export const DatabaseOptimizerTab: React.FC = () => {
  const [metricTarget, setMetricTarget] = useState('cpu');
  const [serverTarget, setServerTarget] = useState('us-east-prod-1');
  const [benchmarks, setBenchmarks] = useState<BenchmarkMethod[]>([]);
  const [ddlSchema, setDdlSchema] = useState<string>('');
  const [tableRowsTotal, setTableRowsTotal] = useState<number>(0);
  const [isRunning, setIsRunning] = useState(false);

  const runBenchmark = async () => {
    setIsRunning(true);
    try {
      const res = await fetch(`/api/database/benchmark?metric=${metricTarget}&server=${serverTarget}`);
      const data = await res.json();
      setBenchmarks(data.benchmarks || []);
      setDdlSchema(data.ddlSchema || '');
      setTableRowsTotal(data.tableRowsTotal || 0);
    } catch (err) {
      console.error('Benchmark execution failed:', err);
    } finally {
      setIsRunning(false);
    }
  };

  useEffect(() => {
    runBenchmark();
  }, [metricTarget, serverTarget]);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="p-6 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-900 to-cyan-950/40 border border-slate-800 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400">
              <Database className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-100">Database Schema & Query Optimization Engine</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            Optimized time-series storage architecture featuring range partitioning, composite B-Tree indexes, BRIN block indexing, automated continuous rollup aggregation, and Redis L1 caching.
          </p>
        </div>

        <button
          onClick={runBenchmark}
          disabled={isRunning}
          className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold font-mono transition-all shadow-md shadow-cyan-950/50"
        >
          <Play className={`w-3.5 h-3.5 fill-current ${isRunning ? 'animate-spin' : ''}`} />
          <span>{isRunning ? 'Benchmarking...' : 'Run Query Benchmark'}</span>
        </button>
      </div>

      {/* Benchmark Comparison Results */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-800 gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider font-mono">
              Live Access Path Query Benchmark (EXPLAIN ANALYZE)
            </h3>
            <p className="text-xs text-slate-400">
              Comparing 4 query retrieval strategies across {tableRowsTotal.toLocaleString()} historical metric records
            </p>
          </div>

          <div className="flex items-center space-x-2 text-xs font-mono">
            <select
              value={metricTarget}
              onChange={(e) => setMetricTarget(e.target.value)}
              className="bg-slate-800 border border-slate-700 text-slate-200 rounded-lg px-2 py-1"
            >
              <option value="cpu">Metric: CPU</option>
              <option value="memory">Metric: Memory</option>
              <option value="traffic">Metric: Traffic</option>
              <option value="latency">Metric: Latency</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {benchmarks.map((b, idx) => {
            const isFastest = idx === benchmarks.length - 1;
            return (
              <div
                key={idx}
                className={`p-4 rounded-xl border flex flex-col justify-between transition-all ${
                  isFastest
                    ? 'bg-cyan-950/30 border-cyan-500 shadow-cyan-950/50 shadow-lg'
                    : 'bg-slate-800/40 border-slate-800'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase font-mono border ${
                        b.badgeColor === 'cyan'
                          ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                          : b.badgeColor === 'emerald'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          : b.badgeColor === 'amber'
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                      }`}
                    >
                      {b.badge}
                    </span>
                    <span className="text-[10px] text-slate-500 font-mono">Cost: {b.cost}</span>
                  </div>

                  <h4 className="text-sm font-bold text-slate-100">{b.method}</h4>
                  <p className="text-xs text-slate-400 mt-1">{b.description}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/80 font-mono space-y-1">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-slate-400">Latency:</span>
                    <span className={`text-lg font-extrabold ${isFastest ? 'text-cyan-400' : 'text-slate-100'}`}>
                      {b.executionTimeMs} ms
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Pages / Rows:</span>
                    <span>{b.rowsScanned.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-bold text-emerald-400">
                    <span>Performance:</span>
                    <span>{b.speedup}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Database Schema DDL */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-slate-100 uppercase tracking-wider font-mono">
              Production DDL Schema & Index Architecture
            </h3>
            <p className="text-xs text-slate-400">Time-series partitioning and indexing statements for high-throughput query optimization</p>
          </div>
          <span className="text-xs font-mono text-cyan-400">PostgreSQL 16 / TimescaleDB DDL</span>
        </div>

        <pre className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-cyan-300 whitespace-pre-wrap leading-relaxed overflow-x-auto">
          {ddlSchema}
        </pre>
      </div>
    </div>
  );
};
