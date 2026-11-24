import React, { useState } from 'react';
import {
  ChartType,
  MetricDataPoint,
  ServerMetrics,
  UserAnalytics,
  WidgetConfig,
  WidgetSize,
  WidgetType,
} from '../../types/dashboard.js';
import { WidgetCard } from '../WidgetCard.js';
import { CpuWidget } from '../widgets/CpuWidget.js';
import { MemoryWidget } from '../widgets/MemoryWidget.js';
import { TrafficWidget } from '../widgets/TrafficWidget.js';
import { UserAnalyticsWidget } from '../widgets/UserAnalyticsWidget.js';
import { RedisHealthWidget } from '../widgets/RedisHealthWidget.js';
import { LatencyWidget } from '../widgets/LatencyWidget.js';
import { ErrorRateWidget } from '../widgets/ErrorRateWidget.js';
import { DiskIoWidget } from '../widgets/DiskIoWidget.js';
import { WidgetConfigModal } from '../modals/WidgetConfigModal.js';
import { AddWidgetModal } from '../modals/AddWidgetModal.js';
import {
  Download,
  Filter,
  Plus,
  RotateCcw,
  Sparkles,
  SlidersHorizontal,
  CloudDownload,
  Share2,
} from 'lucide-react';
import { exportReportToGoogleDrive } from '../../lib/googleAuth.js';

interface DashboardTabProps {
  metrics: ServerMetrics;
  analytics: UserAnalytics;
  redisStats: any;
  metricHistories: {
    cpu: Array<{ timestamp: number; value: number }>;
    memory: Array<{ timestamp: number; value: number }>;
    traffic: Array<{ timestamp: number; value: number }>;
    latency: Array<{ timestamp: number; value: number }>;
    errorRate: Array<{ timestamp: number; value: number }>;
    disk: Array<{ timestamp: number; value: number }>;
  };
  timeRange: '15m' | '1h' | '24h' | '7d' | '30d';
  setTimeRange: (tr: '15m' | '1h' | '24h' | '7d' | '30d') => void;
  selectedServer: string;
}

const DEFAULT_WIDGETS: WidgetConfig[] = [
  {
    id: 'w_cpu',
    type: 'cpu',
    title: 'CPU Load & Multi-Core Utilization',
    size: '2x1',
    chartType: 'spline',
    visible: true,
    refreshIntervalMs: 1000,
    warningThreshold: 75,
    criticalThreshold: 90,
    colorScheme: 'cyan',
    order: 0,
  },
  {
    id: 'w_traffic',
    type: 'traffic',
    title: 'Ingress Traffic & Spikes',
    size: '2x1',
    chartType: 'spline',
    visible: true,
    refreshIntervalMs: 1000,
    warningThreshold: 380,
    criticalThreshold: 450,
    colorScheme: 'rose',
    order: 1,
  },
  {
    id: 'w_memory',
    type: 'memory',
    title: 'Memory Pressure & Heap',
    size: '2x1',
    chartType: 'spline',
    visible: true,
    refreshIntervalMs: 1000,
    warningThreshold: 80,
    criticalThreshold: 90,
    colorScheme: 'purple',
    order: 2,
  },
  {
    id: 'w_analytics',
    type: 'userAnalytics',
    title: 'Real-Time User Traffic & Geo',
    size: '2x1',
    chartType: 'bar',
    visible: true,
    refreshIntervalMs: 1000,
    colorScheme: 'emerald',
    order: 3,
  },
  {
    id: 'w_redis',
    type: 'redisHealth',
    title: 'Redis Cache & L1 Performance',
    size: '1x1',
    chartType: 'gauge',
    visible: true,
    refreshIntervalMs: 1000,
    colorScheme: 'amber',
    order: 4,
  },
  {
    id: 'w_latency',
    type: 'latency',
    title: 'Response Latency Percentiles',
    size: '1x1',
    chartType: 'spline',
    visible: true,
    refreshIntervalMs: 1000,
    warningThreshold: 150,
    criticalThreshold: 250,
    colorScheme: 'amber',
    order: 5,
  },
  {
    id: 'w_error',
    type: 'errorRate',
    title: 'HTTP Error Rate & Faults',
    size: '1x1',
    chartType: 'bar',
    visible: true,
    refreshIntervalMs: 1000,
    warningThreshold: 2.5,
    criticalThreshold: 4.0,
    colorScheme: 'rose',
    order: 6,
  },
];

export const DashboardTab: React.FC<DashboardTabProps> = ({
  metrics,
  analytics,
  redisStats,
  metricHistories,
  timeRange,
  setTimeRange,
  selectedServer,
}) => {
  const [widgets, setWidgets] = useState<WidgetConfig[]>(() => {
    try {
      const saved = localStorage.getItem('pulsegrid_widgets_layout');
      if (saved) return JSON.parse(saved);
    } catch {}
    return DEFAULT_WIDGETS;
  });

  const [activeConfigWidget, setActiveConfigWidget] = useState<WidgetConfig | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const saveWidgets = (updated: WidgetConfig[]) => {
    setWidgets(updated);
    try {
      localStorage.setItem('pulsegrid_widgets_layout', JSON.stringify(updated));
    } catch {}
  };

  const handleUpdateConfig = (id: string, updates: Partial<WidgetConfig>) => {
    const updated = widgets.map((w) => (w.id === id ? { ...w, ...updates } : w));
    saveWidgets(updated);
  };

  const handleRemoveWidget = (id: string) => {
    const updated = widgets.filter((w) => w.id !== id);
    saveWidgets(updated);
  };

  const handleResetDefaultLayout = () => {
    saveWidgets(DEFAULT_WIDGETS);
  };

  const handleAddWidget = (type: WidgetType) => {
    const newConfig: WidgetConfig = {
      id: `w_${type}_${Date.now()}`,
      type,
      title: type === 'cpu' ? 'CPU Load' : type === 'memory' ? 'Memory Usage' : type === 'traffic' ? 'Traffic Spikes' : type === 'userAnalytics' ? 'User Analytics' : type === 'redisHealth' ? 'Redis L1 Cache' : type === 'latency' ? 'Latency Percentiles' : type === 'errorRate' ? 'HTTP Error Rate' : 'NVMe Disk I/O',
      size: type === 'cpu' || type === 'memory' || type === 'traffic' || type === 'userAnalytics' ? '2x1' : '1x1',
      chartType: type === 'userAnalytics' ? 'bar' : 'spline',
      visible: true,
      refreshIntervalMs: 1000,
      warningThreshold: type === 'cpu' ? 75 : type === 'traffic' ? 380 : 80,
      criticalThreshold: type === 'cpu' ? 90 : type === 'traffic' ? 450 : 92,
      colorScheme: type === 'traffic' || type === 'errorRate' ? 'rose' : type === 'memory' ? 'purple' : type === 'userAnalytics' ? 'emerald' : 'cyan',
      order: widgets.length,
    };
    saveWidgets([...widgets, newConfig]);
  };

  const handleExportData = async (format: 'json' | 'csv' | 'drive') => {
    const exportPayload = {
      server: selectedServer,
      timestamp: new Date().toISOString(),
      metrics,
      analytics,
      redisStats,
      histories: metricHistories,
    };

    if (format === 'drive') {
      setExportNotice('Uploading to Google Drive...');
      const res = await exportReportToGoogleDrive(
        `PulseGrid-Health-Report-${selectedServer}-${Date.now()}.json`,
        JSON.stringify(exportPayload, null, 2),
        'application/json'
      );
      if (res.success) {
        setExportNotice(`Exported to Google Drive (ID: ${res.fileId})`);
      } else {
        setExportNotice(`Drive export: ${res.error || 'Failed'}`);
      }
      setTimeout(() => setExportNotice(null), 4000);
      return;
    }

    if (format === 'json') {
      const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pulsegrid-metrics-${selectedServer}-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      // CSV format
      const rows = [
        ['Timestamp', 'Metric', 'Value', 'Unit', 'Server'],
        ...metricHistories.cpu.map((p) => [new Date(p.timestamp).toISOString(), 'CPU', p.value, '%', selectedServer]),
        ...metricHistories.traffic.map((p) => [new Date(p.timestamp).toISOString(), 'Traffic', p.value, 'req/s', selectedServer]),
        ...metricHistories.memory.map((p) => [new Date(p.timestamp).toISOString(), 'Memory', p.value, '%', selectedServer]),
      ];
      const csvContent = rows.map((e) => e.join(',')).join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pulsegrid-telemetry-${selectedServer}-${Date.now()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="space-y-6">
      {/* Action Sub-Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-900/60 border border-slate-800 backdrop-blur-md">
        
        {/* Left: Summary Metrics Ribbon */}
        <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
          <div className="flex items-center space-x-2 pr-3 border-r border-slate-800">
            <span className="text-slate-400">Node:</span>
            <span className="text-cyan-400 font-bold">{selectedServer}</span>
          </div>
          <div className="flex items-center space-x-2 pr-3 border-r border-slate-800">
            <span className="text-slate-400">CPU:</span>
            <span className={`font-bold ${metrics.cpu.usagePercent > 80 ? 'text-rose-400' : 'text-slate-100'}`}>
              {metrics.cpu.usagePercent}%
            </span>
          </div>
          <div className="flex items-center space-x-2 pr-3 border-r border-slate-800">
            <span className="text-slate-400">Memory:</span>
            <span className={`font-bold ${metrics.memory.usagePercent > 80 ? 'text-amber-400' : 'text-slate-100'}`}>
              {metrics.memory.usagePercent}%
            </span>
          </div>
          <div className="flex items-center space-x-2 pr-3 border-r border-slate-800">
            <span className="text-slate-400">Throughput:</span>
            <span className={`font-bold ${metrics.network.trafficSpikeDetected ? 'text-rose-400' : 'text-slate-100'}`}>
              {metrics.network.requestsPerSec} req/s
            </span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-slate-400">P95 SLA:</span>
            <span className="text-emerald-400 font-bold">{metrics.http.latencyP95}ms</span>
          </div>
        </div>

        {/* Right: Controls & Layout Management */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Add Widget Button */}
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition-all shadow-md"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Widget</span>
          </button>

          {/* Reset Layout */}
          <button
            onClick={handleResetDefaultLayout}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 transition-colors"
            title="Reset to default grid layout"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          {/* Export Dropdown */}
          <div className="relative group">
            <button className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-all">
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
            </button>
            <div className="absolute right-0 mt-1 w-44 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl p-1 z-30 hidden group-hover:block animate-in fade-in">
              <button
                onClick={() => handleExportData('csv')}
                className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-300 hover:bg-slate-800"
              >
                Export as CSV (.csv)
              </button>
              <button
                onClick={() => handleExportData('json')}
                className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-slate-300 hover:bg-slate-800"
              >
                Export as JSON (.json)
              </button>
              <button
                onClick={() => handleExportData('drive')}
                className="w-full text-left px-3 py-1.5 rounded-lg text-xs text-cyan-400 hover:bg-slate-800 flex items-center space-x-1.5"
              >
                <CloudDownload className="w-3 h-3" />
                <span>Backup to Google Drive</span>
              </button>
            </div>
          </div>

        </div>
      </div>

      {exportNotice && (
        <div className="p-3 rounded-xl bg-cyan-950/60 border border-cyan-500/40 text-cyan-200 text-xs font-mono animate-in fade-in">
          {exportNotice}
        </div>
      )}

      {/* Grid of Customizable Widgets */}
      <div className="grid grid-cols-12 gap-5">
        {widgets
          .filter((w) => w.visible)
          .map((config) => {
            let isBreached = false;
            let breachSeverity: 'CRITICAL' | 'WARNING' = 'CRITICAL';

            if (config.type === 'cpu') {
              if (config.criticalThreshold && metrics.cpu.usagePercent >= config.criticalThreshold) {
                isBreached = true;
                breachSeverity = 'CRITICAL';
              } else if (config.warningThreshold && metrics.cpu.usagePercent >= config.warningThreshold) {
                isBreached = true;
                breachSeverity = 'WARNING';
              }
            } else if (config.type === 'traffic') {
              if (metrics.network.trafficSpikeDetected) {
                isBreached = true;
                breachSeverity = 'CRITICAL';
              }
            } else if (config.type === 'memory') {
              if (config.criticalThreshold && metrics.memory.usagePercent >= config.criticalThreshold) {
                isBreached = true;
                breachSeverity = 'CRITICAL';
              }
            } else if (config.type === 'errorRate') {
              if (metrics.http.errorRatePercent >= 3.0) {
                isBreached = true;
                breachSeverity = 'CRITICAL';
              }
            }

            return (
              <WidgetCard
                key={config.id}
                config={config}
                onUpdateConfig={handleUpdateConfig}
                onRemove={handleRemoveWidget}
                onOpenSettings={(cfg) => setActiveConfigWidget(cfg)}
                isBreached={isBreached}
                breachSeverity={breachSeverity}
              >
                {config.type === 'cpu' && (
                  <CpuWidget metrics={metrics} history={metricHistories.cpu} config={config} />
                )}
                {config.type === 'memory' && (
                  <MemoryWidget metrics={metrics} history={metricHistories.memory} config={config} />
                )}
                {config.type === 'traffic' && (
                  <TrafficWidget metrics={metrics} history={metricHistories.traffic} config={config} />
                )}
                {config.type === 'userAnalytics' && (
                  <UserAnalyticsWidget analytics={analytics} config={config} />
                )}
                {config.type === 'redisHealth' && (
                  <RedisHealthWidget stats={redisStats} config={config} />
                )}
                {config.type === 'latency' && (
                  <LatencyWidget metrics={metrics} history={metricHistories.latency} config={config} />
                )}
                {config.type === 'errorRate' && (
                  <ErrorRateWidget metrics={metrics} history={metricHistories.errorRate} config={config} />
                )}
                {config.type === 'diskIo' && (
                  <DiskIoWidget metrics={metrics} history={metricHistories.disk} config={config} />
                )}
              </WidgetCard>
            );
          })}
      </div>

      {/* Config Modal */}
      <WidgetConfigModal
        widget={activeConfigWidget}
        isOpen={Boolean(activeConfigWidget)}
        onClose={() => setActiveConfigWidget(null)}
        onSave={handleUpdateConfig}
      />

      {/* Add Widget Modal */}
      <AddWidgetModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAdd={handleAddWidget}
        existingTypes={widgets.map((w) => w.type)}
      />
    </div>
  );
};
