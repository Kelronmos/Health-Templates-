import React from 'react';
import { ServerMetrics, WidgetConfig } from '../../types/dashboard.js';
import { AreaSplineChart } from '../charts/AreaSplineChart.js';
import { BarMetricChart } from '../charts/BarMetricChart.js';
import { AlertTriangle, CheckCircle, ShieldX } from 'lucide-react';

interface ErrorRateWidgetProps {
  metrics: ServerMetrics;
  history: Array<{ timestamp: number; value: number }>;
  config: WidgetConfig;
}

export const ErrorRateWidget: React.FC<ErrorRateWidgetProps> = ({ metrics, history, config }) => {
  const { chartType, warningThreshold = 2.0, criticalThreshold = 4.0, colorScheme = 'rose' } = config;
  const errorRate = metrics.http.errorRatePercent;
  const isBreached = errorRate >= warningThreshold;

  if (chartType === 'bar') {
    const errorItems = [
      { label: '2xx Success', value: metrics.http.status2xx, color: '#10b981' },
      { label: '4xx Client Errors', value: metrics.http.status4xx, color: '#f59e0b' },
      { label: '5xx Server Faults', value: metrics.http.status5xx, color: '#ef4444' },
    ];
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
          <span>Total Requests: <strong className="text-slate-100">{metrics.network.requestsPerSec} req/s</strong></span>
          <span>Failure Rate: <strong className={isBreached ? 'text-rose-400 font-bold' : 'text-emerald-400'}>{errorRate}%</strong></span>
        </div>
        <BarMetricChart items={errorItems} unit=" req/s" height={120} />
      </div>
    );
  }

  return (
    <div className="flex flex-col space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <div className={`p-1.5 rounded-lg ${isBreached ? 'bg-rose-500/20 text-rose-400 animate-pulse' : 'bg-emerald-500/10 text-emerald-400'}`}>
            {isBreached ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
          </div>
          <div>
            <div className="text-2xl font-bold font-mono text-slate-100 flex items-center space-x-2">
              <span className={errorRate > 3 ? 'text-rose-400' : 'text-slate-100'}>
                {errorRate.toFixed(2)}%
              </span>
              <span className="text-xs font-normal text-slate-400">Error Rate</span>
            </div>
            <div className="text-[10px] text-slate-400">
              5xx: {metrics.http.status5xx} req/s • 4xx: {metrics.http.status4xx} req/s • 2xx: {metrics.http.status2xx} req/s
            </div>
          </div>
        </div>

        <div className="text-right text-[11px] font-mono">
          <div className="text-slate-400">Availability</div>
          <div className="text-emerald-400 font-bold">
            {(100 - errorRate).toFixed(2)}% SLA
          </div>
        </div>
      </div>

      <AreaSplineChart
        data={history}
        color={colorScheme}
        unit="%"
        height={config.size === '2x2' ? 220 : 135}
        warningThreshold={warningThreshold}
        criticalThreshold={criticalThreshold}
      />
    </div>
  );
};
