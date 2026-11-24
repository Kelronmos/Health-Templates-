import React, { useEffect, useState } from 'react';
import { HistoricalQueryPlan, MetricDataPoint } from '../../types/dashboard.js';
import { AreaSplineChart } from '../charts/AreaSplineChart.js';
import {
  Calendar,
  Clock,
  Cpu,
  Database,
  Flame,
  HardDrive,
  Layers,
  RefreshCw,
  Search,
  Sparkles,
  Zap,
} from 'lucide-react';

interface HistoricalTabProps {
  selectedServer: string;
}

export const HistoricalTab: React.FC<HistoricalTabProps> = ({ selectedServer }) => {
  const [selectedMetric, setSelectedMetric] = useState<'cpu' | 'memory' | 'traffic' | 'latency' | 'errorRate'>('cpu');
  const [timeRange, setTimeRange] = useState<'15m' | '1h' | '24h' | '7d' | '30d'>('24h');
  const [useOptimization, setUseOptimization] = useState(true);
  const [useCache, setUseCache] = useState(true);

  const [dataPoints, setDataPoints] = useState<MetricDataPoint[]>([]);
  const [queryPlan, setQueryPlan] = useState<HistoricalQueryPlan | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const fetchHistory = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(
        `/api/telemetry/history?metric=${selectedMetric}&server=${selectedServer}&timeRange=${timeRange}&useCache=${useCache}&useOptimization=${useOptimization}`
      );
      const data = await res.json();
      setDataPoints(data.points || []);
      setQueryPlan(data.plan || null);
    } catch (err) {
      console.error('Failed to fetch historical telemetry:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [selectedMetric, timeRange, selectedServer, useOptimization, useCache]);

  const metricConfig = {
    cpu: { label: 'CPU Load Trend', unit: '%', color: 'cyan' as const, warning: 75, critical: 90 },
    memory: { label: 'Memory Allocation Trend', unit: '%', color: 'purple' as const, warning: 80, critical: 90 },
    traffic: { label: 'Traffic Ingress & Spikes', unit: ' req/s', color: 'rose' as const, warning: 380, critical: 450 },
    latency: { label: 'SLA Response Latency', unit: 'ms', color: 'amber' as const, warning: 150, critical: 250 },
    errorRate: { label: 'HTTP 5xx Error Rate', unit: '%', color: 'rose' as const, warning: 2.5, critical: 4.0 },
  }[selectedMetric];

  return (
    <div className="space-y-6">
      {/* Top Filter and Configuration Ribbon */}
      <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 backdrop-blur-md flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        
        {/* Metric Selector Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
          <button
            onClick={() => setSelectedMetric('cpu')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all ${
              selectedMetric === 'cpu'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Cpu className="w-3.5 h-3.5 text-cyan-400" />
            <span>CPU Load</span>
          </button>

          <button
            onClick={() => setSelectedMetric('memory')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all ${
              selectedMetric === 'memory'
                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5 text-purple-400" />
            <span>Memory</span>
          </button>

          <button
            onClick={() => setSelectedMetric('traffic')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all ${
              selectedMetric === 'traffic'
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-rose-400" />
            <span>Traffic Spikes</span>
          </button>

          <button
            onClick={() => setSelectedMetric('latency')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all ${
              selectedMetric === 'latency'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>Latency</span>
          </button>
        </div>

        {/* Time-Range Selector Buttons */}
        <div className="flex items-center space-x-2">
          <div className="flex items-center space-x-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs font-mono font-semibold">
            {(['15m', '1h', '24h', '7d', '30d'] as const).map((tr) => (
              <button
                key={tr}
                onClick={() => setTimeRange(tr)}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  timeRange === tr
                    ? 'bg-cyan-500 text-slate-950 font-bold shadow-md'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tr === '15m'
                  ? '15 Mins'
                  : tr === '1h'
                  ? 'Last Hour'
                  : tr === '24h'
                  ? 'Day (24h)'
                  : tr === '7d'
                  ? 'Week (7d)'
                  : 'Month (30d)'}
              </button>
            ))}
          </div>

          <button
            onClick={fetchHistory}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
            title="Refresh historical query"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-cyan-400' : ''}`} />
          </button>
        </div>

      </div>

      {/* Main Historical Chart Card */}
      <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-800 gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-100 flex items-center space-x-2">
              <span>{metricConfig.label}</span>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 text-cyan-400 border border-slate-700">
                {selectedServer} • {timeRange.toUpperCase()}
              </span>
            </h3>
            <p className="text-xs text-slate-400">
              Downsampled time-series aggregation query with composite index optimization
            </p>
          </div>

          {/* Query Optimization Toggles */}
          <div className="flex items-center space-x-3 text-xs">
            <label className="flex items-center space-x-1.5 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={useOptimization}
                onChange={(e) => setUseOptimization(e.target.checked)}
                className="rounded border-slate-700 bg-slate-800 text-cyan-500 focus:ring-0"
              />
              <span className="text-[11px] font-mono">B-Tree Index Scan</span>
            </label>

            <label className="flex items-center space-x-1.5 cursor-pointer text-slate-300">
              <input
                type="checkbox"
                checked={useCache}
                onChange={(e) => setUseCache(e.target.checked)}
                className="rounded border-slate-700 bg-slate-800 text-cyan-500 focus:ring-0"
              />
              <span className="text-[11px] font-mono">Redis L1 Cache</span>
            </label>
          </div>
        </div>

        {/* Chart View */}
        <AreaSplineChart
          data={dataPoints}
          color={metricConfig.color}
          unit={metricConfig.unit}
          height={280}
          warningThreshold={metricConfig.warning}
          criticalThreshold={metricConfig.critical}
        />
      </div>

      {/* Query Execution Plan & Optimizer Card */}
      {queryPlan && (
        <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 font-mono text-xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center space-x-2 text-cyan-400 font-bold">
              <Database className="w-4 h-4" />
              <span>Query Execution Plan & Optimization Telemetry</span>
            </div>

            <div className="flex items-center space-x-2">
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                queryPlan.cacheHit
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
              }`}>
                {queryPlan.scanMethod}
              </span>
              <span className="text-slate-400">
                Execution Time: <strong className="text-slate-100">{queryPlan.executionTimeMs} ms</strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 py-1">
            <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
              <div className="text-[10px] text-slate-500 uppercase">Rows Scanned</div>
              <div className="text-base font-bold text-slate-200 mt-0.5">
                {queryPlan.totalRowsScanned.toLocaleString()}
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
              <div className="text-[10px] text-slate-500 uppercase">Points Returned</div>
              <div className="text-base font-bold text-slate-200 mt-0.5">
                {queryPlan.rowsReturned}
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
              <div className="text-[10px] text-slate-500 uppercase">Speedup Multiplier</div>
              <div className="text-base font-bold text-emerald-400 mt-0.5">
                {queryPlan.speedupMultiplier || 1}x faster
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
              <div className="text-[10px] text-slate-500 uppercase">Optimizer Cost</div>
              <div className="text-base font-bold text-amber-400 mt-0.5">
                {queryPlan.costEstimate.totalCost}
              </div>
            </div>
          </div>

          <div>
            <span className="text-[11px] text-slate-400 block mb-1">Generated SQL Statement:</span>
            <pre className="p-3 rounded-xl bg-slate-950 text-slate-300 border border-slate-800 text-[11px] overflow-x-auto leading-relaxed">
              {queryPlan.query}
            </pre>
          </div>
        </div>
      )}

    </div>
  );
};
