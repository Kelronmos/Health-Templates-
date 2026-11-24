import React from 'react';
import { ServerMetrics, WidgetConfig } from '../../types/dashboard.js';
import { AreaSplineChart } from '../charts/AreaSplineChart.js';
import { GaugeWidget } from '../charts/GaugeWidget.js';
import { BarMetricChart } from '../charts/BarMetricChart.js';
import { Cpu, Zap } from 'lucide-react';

interface CpuWidgetProps {
  metrics: ServerMetrics;
  history: Array<{ timestamp: number; value: number }>;
  config: WidgetConfig;
}

export const CpuWidget: React.FC<CpuWidgetProps> = ({ metrics, history, config }) => {
  const { chartType, warningThreshold = 75, criticalThreshold = 90, colorScheme = 'cyan' } = config;

  if (chartType === 'gauge') {
    return (
      <div className="flex flex-col items-center justify-center">
        <GaugeWidget
          value={metrics.cpu.usagePercent}
          min={0}
          max={100}
          unit="%"
          title="CPU Utilization"
          warningThreshold={warningThreshold}
          criticalThreshold={criticalThreshold}
          size={160}
        />
        <div className="grid grid-cols-3 gap-2 w-full mt-2 text-center text-[11px] font-mono border-t border-slate-800 pt-2">
          <div>
            <span className="text-slate-500">1m Load</span>
            <div className="text-slate-200 font-bold">{metrics.cpu.loadAvg[0]}</div>
          </div>
          <div>
            <span className="text-slate-500">5m Load</span>
            <div className="text-slate-200 font-bold">{metrics.cpu.loadAvg[1]}</div>
          </div>
          <div>
            <span className="text-slate-500">Processes</span>
            <div className="text-slate-200 font-bold">{metrics.cpu.processes}</div>
          </div>
        </div>
      </div>
    );
  }

  if (chartType === 'bar') {
    const coreItems = metrics.cpu.cores.map((c, i) => ({
      label: `Core #${i + 1}`,
      value: c,
      color: c >= criticalThreshold ? '#ef4444' : c >= warningThreshold ? '#f59e0b' : '#06b6d4',
    }));
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
          <span>Overall Load: <strong className="text-slate-100">{metrics.cpu.usagePercent}%</strong></span>
          <span>Temp: <strong className="text-slate-200">{metrics.cpu.temperatureC}°C</strong></span>
        </div>
        <BarMetricChart items={coreItems} maxValue={100} unit="%" height={120} />
      </div>
    );
  }

  // Default: Area Spline Chart
  return (
    <div className="flex flex-col space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400">
            <Cpu className="w-4 h-4" />
          </div>
          <div>
            <div className="text-2xl font-bold font-mono text-slate-100">
              {metrics.cpu.usagePercent.toFixed(1)}%
            </div>
            <div className="text-[10px] text-slate-400">
              Load Avg: {metrics.cpu.loadAvg.join(', ')} • {metrics.cpu.cores.length} Cores
            </div>
          </div>
        </div>

        <div className="text-right text-[11px] font-mono">
          <div className="text-slate-400">Process Count</div>
          <div className="text-slate-200 font-bold">{metrics.cpu.processes} active</div>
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
