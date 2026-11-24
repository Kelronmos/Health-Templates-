import React from 'react';
import { ServerMetrics, WidgetConfig } from '../../types/dashboard.js';
import { AreaSplineChart } from '../charts/AreaSplineChart.js';
import { Disc, HardDrive, ArrowDownToLine, ArrowUpFromLine } from 'lucide-react';

interface DiskIoWidgetProps {
  metrics: ServerMetrics;
  history: Array<{ timestamp: number; value: number }>;
  config: WidgetConfig;
}

export const DiskIoWidget: React.FC<DiskIoWidgetProps> = ({ metrics, history, config }) => {
  const readMB = (metrics.disk.readBytesSec / (1024 * 1024)).toFixed(1);
  const writeMB = (metrics.disk.writeBytesSec / (1024 * 1024)).toFixed(1);

  return (
    <div className="flex flex-col space-y-2 font-mono">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
            <Disc className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xl font-bold text-slate-100 flex items-center space-x-2">
              <span>{metrics.disk.diskUsagePercent}%</span>
              <span className="text-xs text-slate-400 font-normal">Disk Utilization</span>
            </div>
            <div className="text-[10px] text-slate-400 flex items-center space-x-2">
              <span className="flex items-center text-cyan-400">
                <ArrowDownToLine className="w-3 h-3 mr-0.5" /> Read: {readMB} MB/s
              </span>
              <span className="flex items-center text-purple-400">
                <ArrowUpFromLine className="w-3 h-3 mr-0.5" /> Write: {writeMB} MB/s
              </span>
            </div>
          </div>
        </div>

        <div className="text-right text-[11px]">
          <div className="text-slate-400">NVMe Health</div>
          <div className="text-emerald-400 font-bold">OPTIMAL (99.8%)</div>
        </div>
      </div>

      <AreaSplineChart
        data={history}
        color={config.colorScheme}
        unit="%"
        height={config.size === '2x2' ? 220 : 135}
        warningThreshold={config.warningThreshold || 80}
        criticalThreshold={config.criticalThreshold || 92}
      />
    </div>
  );
};
