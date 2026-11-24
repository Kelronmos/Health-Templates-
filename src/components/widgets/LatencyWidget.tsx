import React from 'react';
import { ServerMetrics, WidgetConfig } from '../../types/dashboard.js';
import { AreaSplineChart } from '../charts/AreaSplineChart.js';
import { BarMetricChart } from '../charts/BarMetricChart.js';
import { GaugeWidget } from '../charts/GaugeWidget.js';
import { Clock, ShieldAlert, Timer } from 'lucide-react';

interface LatencyWidgetProps {
  metrics: ServerMetrics;
  history: Array<{ timestamp: number; value: number }>;
  config: WidgetConfig;
}

export const LatencyWidget: React.FC<LatencyWidgetProps> = ({ metrics, history, config }) => {
  const { chartType, warningThreshold = 150, criticalThreshold = 250, colorScheme = 'amber' } = config;
  const p95 = metrics.http.latencyP95;
  const p99 = metrics.http.latencyP99;
  const isHighLatency = p99 >= warningThreshold;

  if (chartType === 'gauge') {
    return (
      <div className="flex flex-col items-center justify-center">
        <GaugeWidget
          value={p95}
          min={0}
          max={350}
          unit="ms"
          title="P95 SLA Response Time"
          warningThreshold={warningThreshold}
          criticalThreshold={criticalThreshold}
          size={160}
        />
        <div className="grid grid-cols-3 gap-2 w-full mt-2 text-center text-[11px] font-mono border-t border-slate-800 pt-2">
          <div>
            <span className="text-slate-500">P50</span>
            <div className="text-slate-200 font-bold">{metrics.http.latencyP50}ms</div>
          </div>
          <div>
            <span className="text-slate-500">P95</span>
            <div className="text-amber-400 font-bold">{metrics.http.latencyP95}ms</div>
          </div>
          <div>
            <span className="text-slate-500">P99</span>
            <div className="text-rose-400 font-bold">{metrics.http.latencyP99}ms</div>
          </div>
        </div>
      </div>
    );
  }

  if (chartType === 'bar') {
    const percentileItems = [
      { label: 'P50 (Median)', value: metrics.http.latencyP50, color: '#34d399', percentage: Math.min(100, (metrics.http.latencyP50 / 300) * 100) },
      { label: 'P90 Standard', value: Number((metrics.http.latencyP50 * 1.5).toFixed(1)), color: '#38bdf8', percentage: Math.min(100, (metrics.http.latencyP50 * 1.5 / 300) * 100) },
      { label: 'P95 Percentile', value: metrics.http.latencyP95, color: '#fbbf24', percentage: Math.min(100, (metrics.http.latencyP95 / 300) * 100) },
      { label: 'P99 Edge SLA', value: metrics.http.latencyP99, color: metrics.http.latencyP99 > 200 ? '#f43f5e' : '#f59e0b', percentage: Math.min(100, (metrics.http.latencyP99 / 300) * 100) },
    ];
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
          <span>Target SLA: <strong className="text-slate-200">&lt; 150ms</strong></span>
          <span>Max Spike: <strong className="text-rose-400">{metrics.http.latencyP99}ms</strong></span>
        </div>
        <BarMetricChart items={percentileItems} unit="ms" height={120} />
      </div>
    );
  }

  return (
    <div className="flex flex-col space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400">
            <Timer className="w-4 h-4" />
          </div>
          <div>
            <div className="text-2xl font-bold font-mono text-slate-100 flex items-center space-x-2">
              <span>{p95.toFixed(1)} <span className="text-sm font-normal text-slate-400">ms (P95)</span></span>
              {isHighLatency && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  DEGRADED
                </span>
              )}
            </div>
            <div className="text-[10px] text-slate-400">
              P50: {metrics.http.latencyP50}ms • P99: {metrics.http.latencyP99}ms • SLA: 99.9%
            </div>
          </div>
        </div>

        <div className="text-right text-[11px] font-mono">
          <div className="text-slate-400">Event Loop Lag</div>
          <div className="text-slate-200 font-bold">{metrics.eventLoop.lagMs} ms</div>
        </div>
      </div>

      <AreaSplineChart
        data={history}
        color={colorScheme}
        unit="ms"
        height={config.size === '2x2' ? 220 : 135}
        warningThreshold={warningThreshold}
        criticalThreshold={criticalThreshold}
      />
    </div>
  );
};
