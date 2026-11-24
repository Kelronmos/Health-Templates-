import React from 'react';
import { ServerMetrics, WidgetConfig } from '../../types/dashboard.js';
import { AreaSplineChart } from '../charts/AreaSplineChart.js';
import { GaugeWidget } from '../charts/GaugeWidget.js';
import { Activity, ArrowDownRight, ArrowUpRight, Flame, Globe } from 'lucide-react';

interface TrafficWidgetProps {
  metrics: ServerMetrics;
  history: Array<{ timestamp: number; value: number }>;
  config: WidgetConfig;
}

export const TrafficWidget: React.FC<TrafficWidgetProps> = ({ metrics, history, config }) => {
  const { chartType, warningThreshold = 350, criticalThreshold = 450, colorScheme = 'rose' } = config;
  const isSpike = metrics.network.trafficSpikeDetected;
  const inMB = (metrics.network.trafficBytesIn / (1024 * 1024)).toFixed(2);
  const outMB = (metrics.network.trafficBytesOut / (1024 * 1024)).toFixed(2);

  if (chartType === 'gauge') {
    return (
      <div className="flex flex-col items-center justify-center">
        <GaugeWidget
          value={metrics.network.requestsPerSec}
          min={0}
          max={600}
          unit=" rps"
          title="Throughput Rate"
          warningThreshold={warningThreshold}
          criticalThreshold={criticalThreshold}
          size={160}
        />
        <div className="grid grid-cols-3 gap-2 w-full mt-2 text-center text-[11px] font-mono border-t border-slate-800 pt-2">
          <div>
            <span className="text-slate-500">Inbound</span>
            <div className="text-slate-200 font-bold">{inMB} MB/s</div>
          </div>
          <div>
            <span className="text-slate-500">Outbound</span>
            <div className="text-slate-200 font-bold">{outMB} MB/s</div>
          </div>
          <div>
            <span className="text-slate-500">Connections</span>
            <div className="text-slate-200 font-bold">{metrics.network.activeConnections}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <div className={`p-1.5 rounded-lg ${isSpike ? 'bg-rose-500/20 text-rose-400 animate-bounce' : 'bg-rose-500/10 text-rose-400'}`}>
            {isSpike ? <Flame className="w-4 h-4" /> : <Activity className="w-4 h-4" />}
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="text-2xl font-bold font-mono text-slate-100">
                {metrics.network.requestsPerSec} <span className="text-sm font-normal text-slate-400">req/s</span>
              </span>
              {isSpike && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-500 text-white tracking-wider animate-pulse">
                  SPIKE DETECTED
                </span>
              )}
            </div>
            <div className="text-[10px] text-slate-400 flex items-center space-x-2 mt-0.5">
              <span className="flex items-center text-cyan-400">
                <ArrowDownRight className="w-3 h-3 mr-0.5" /> {inMB} MB/s
              </span>
              <span className="flex items-center text-purple-400">
                <ArrowUpRight className="w-3 h-3 mr-0.5" /> {outMB} MB/s
              </span>
              <span>• {metrics.network.activeConnections} sockets</span>
            </div>
          </div>
        </div>

        <div className="text-right text-[11px] font-mono">
          <div className="text-slate-400">Anomaly Score</div>
          <div className={`font-bold ${metrics.network.spikeAnomalyScore > 70 ? 'text-rose-400' : 'text-emerald-400'}`}>
            {metrics.network.spikeAnomalyScore} / 100
          </div>
        </div>
      </div>

      <AreaSplineChart
        data={history}
        color={colorScheme}
        unit=" rps"
        height={config.size === '2x2' ? 220 : 135}
        warningThreshold={warningThreshold}
        criticalThreshold={criticalThreshold}
      />
    </div>
  );
};
