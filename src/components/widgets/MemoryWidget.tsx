import React from 'react';
import { ServerMetrics, WidgetConfig } from '../../types/dashboard.js';
import { AreaSplineChart } from '../charts/AreaSplineChart.js';
import { GaugeWidget } from '../charts/GaugeWidget.js';
import { BarMetricChart } from '../charts/BarMetricChart.js';
import { Database, HardDrive } from 'lucide-react';

interface MemoryWidgetProps {
  metrics: ServerMetrics;
  history: Array<{ timestamp: number; value: number }>;
  config: WidgetConfig;
}

export const MemoryWidget: React.FC<MemoryWidgetProps> = ({ metrics, history, config }) => {
  const { chartType, warningThreshold = 80, criticalThreshold = 90, colorScheme = 'purple' } = config;

  if (chartType === 'gauge') {
    return (
      <div className="flex flex-col items-center justify-center">
        <GaugeWidget
          value={metrics.memory.usagePercent}
          min={0}
          max={100}
          unit="%"
          title="Memory Pressure"
          warningThreshold={warningThreshold}
          criticalThreshold={criticalThreshold}
          size={160}
        />
        <div className="grid grid-cols-3 gap-2 w-full mt-2 text-center text-[11px] font-mono border-t border-slate-800 pt-2">
          <div>
            <span className="text-slate-500">Heap Used</span>
            <div className="text-purple-400 font-bold">{metrics.memory.heapUsedMB} MB</div>
          </div>
          <div>
            <span className="text-slate-500">Heap Total</span>
            <div className="text-slate-200 font-bold">{metrics.memory.heapTotalMB} MB</div>
          </div>
          <div>
            <span className="text-slate-500">RSS</span>
            <div className="text-slate-200 font-bold">{metrics.memory.rssMB} MB</div>
          </div>
        </div>
      </div>
    );
  }

  if (chartType === 'bar') {
    const memItems = [
      {
        label: 'Node Heap Used',
        value: metrics.memory.heapUsedMB,
        secondaryValue: `${((metrics.memory.heapUsedMB / metrics.memory.heapTotalMB) * 100).toFixed(0)}%`,
        color: '#a855f7',
      },
      {
        label: 'Process RSS',
        value: metrics.memory.rssMB,
        secondaryValue: 'Physical RAM',
        color: '#c084fc',
      },
      {
        label: 'Buffers & External',
        value: metrics.memory.externalMB,
        secondaryValue: 'C++ bindings',
        color: '#818cf8',
      },
      {
        label: 'System Free',
        value: metrics.memory.systemFreeMB,
        secondaryValue: `${metrics.memory.systemTotalMB} MB Total`,
        color: '#34d399',
      },
    ];
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
          <span>Overall Memory: <strong className="text-purple-400">{metrics.memory.usagePercent}%</strong></span>
          <span>System: <strong className="text-slate-200">{metrics.memory.systemTotalMB} MB</strong></span>
        </div>
        <BarMetricChart items={memItems} unit=" MB" height={120} />
      </div>
    );
  }

  return (
    <div className="flex flex-col space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-400">
            <HardDrive className="w-4 h-4" />
          </div>
          <div>
            <div className="text-2xl font-bold font-mono text-slate-100">
              {metrics.memory.usagePercent.toFixed(1)}%
            </div>
            <div className="text-[10px] text-slate-400">
              Heap: {metrics.memory.heapUsedMB} MB / {metrics.memory.heapTotalMB} MB • RSS: {metrics.memory.rssMB} MB
            </div>
          </div>
        </div>

        <div className="text-right text-[11px] font-mono">
          <div className="text-slate-400">Free System Memory</div>
          <div className="text-emerald-400 font-bold">{metrics.memory.systemFreeMB} MB</div>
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
