import React from 'react';
import { ChartType, WidgetConfig, WidgetSize } from '../types/dashboard.js';
import {
  Activity,
  Maximize2,
  Minimize2,
  MoreVertical,
  Settings2,
  Sliders,
  X,
  GripVertical,
  BarChart2,
  LineChart,
  Gauge as GaugeIcon,
} from 'lucide-react';

interface WidgetCardProps {
  config: WidgetConfig;
  onUpdateConfig: (id: string, updates: Partial<WidgetConfig>) => void;
  onRemove: (id: string) => void;
  onOpenSettings: (config: WidgetConfig) => void;
  isBreached?: boolean;
  breachSeverity?: 'CRITICAL' | 'WARNING';
  children: React.ReactNode;
}

export const WidgetCard: React.FC<WidgetCardProps> = ({
  config,
  onUpdateConfig,
  onRemove,
  onOpenSettings,
  isBreached = false,
  breachSeverity = 'CRITICAL',
  children,
}) => {
  const [menuOpen, setMenuOpen] = React.useState(false);

  // Map widget size to grid column/row spans
  const sizeClasses: Record<WidgetSize, string> = {
    '1x1': 'col-span-12 md:col-span-6 lg:col-span-4 min-h-[290px]',
    '2x1': 'col-span-12 lg:col-span-8 min-h-[290px]',
    '2x2': 'col-span-12 min-h-[380px]',
  };

  const cycleSize = () => {
    const nextSize: Record<WidgetSize, WidgetSize> = {
      '1x1': '2x1',
      '2x1': '2x2',
      '2x2': '1x1',
    };
    onUpdateConfig(config.id, { size: nextSize[config.size] });
  };

  const cycleChartType = () => {
    const nextType: Record<ChartType, ChartType> = {
      spline: 'gauge',
      gauge: 'bar',
      bar: 'sparkline',
      sparkline: 'step',
      step: 'spline',
    };
    onUpdateConfig(config.id, { chartType: nextType[config.chartType] });
  };

  return (
    <div
      className={`relative rounded-xl border bg-slate-900/90 backdrop-blur-md p-4 transition-all duration-300 flex flex-col shadow-lg ${
        sizeClasses[config.size]
      } ${
        isBreached
          ? breachSeverity === 'CRITICAL'
            ? 'border-rose-500/80 shadow-rose-950/40 ring-1 ring-rose-500/50'
            : 'border-amber-500/80 shadow-amber-950/40 ring-1 ring-amber-500/50'
          : 'border-slate-800 hover:border-slate-700/80'
      }`}
    >
      {/* Top Header Bar */}
      <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-800/80">
        <div className="flex items-center space-x-2">
          <GripVertical className="w-4 h-4 text-slate-600 hover:text-slate-400 cursor-grab" />
          <h3 className="text-sm font-semibold text-slate-100 tracking-tight flex items-center space-x-2">
            <span>{config.title}</span>
            {isBreached && (
              <span
                className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider animate-pulse ${
                  breachSeverity === 'CRITICAL'
                    ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                    : 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                }`}
              >
                {breachSeverity}
              </span>
            )}
          </h3>
        </div>

        {/* Action icons */}
        <div className="flex items-center space-x-1">
          {/* Quick chart style toggle */}
          <button
            onClick={cycleChartType}
            title={`Current: ${config.chartType}. Click to cycle view`}
            className="p-1 rounded-md text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          >
            {config.chartType === 'gauge' ? (
              <GaugeIcon className="w-3.5 h-3.5" />
            ) : config.chartType === 'bar' ? (
              <BarChart2 className="w-3.5 h-3.5" />
            ) : (
              <LineChart className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Size toggle */}
          <button
            onClick={cycleSize}
            title={`Size: ${config.size}. Click to cycle`}
            className="p-1 rounded-md text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors text-[10px] font-mono font-bold"
          >
            {config.size}
          </button>

          {/* Settings modal trigger */}
          <button
            onClick={() => onOpenSettings(config)}
            title="Configure widget thresholds & style"
            className="p-1 rounded-md text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <Settings2 className="w-3.5 h-3.5" />
          </button>

          {/* Close / Hide widget */}
          <button
            onClick={() => onRemove(config.id)}
            title="Remove widget from dashboard"
            className="p-1 rounded-md text-slate-500 hover:text-rose-400 hover:bg-rose-950/30 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Widget Content Body */}
      <div className="flex-1 flex flex-col justify-center overflow-hidden">{children}</div>
    </div>
  );
};
