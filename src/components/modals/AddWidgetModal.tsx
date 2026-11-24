import React from 'react';
import { WidgetConfig, WidgetType } from '../../types/dashboard.js';
import {
  Activity,
  Cpu,
  Database,
  Disc,
  Flame,
  HardDrive,
  Plus,
  ShieldAlert,
  Timer,
  Users,
  X,
  Zap,
} from 'lucide-react';

interface AddWidgetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (type: WidgetType) => void;
  existingTypes: WidgetType[];
}

const CATALOG: Array<{
  type: WidgetType;
  title: string;
  description: string;
  icon: React.ReactNode;
  defaultSize: string;
}> = [
  {
    type: 'cpu',
    title: 'CPU Load & Multi-Core Distribution',
    description: 'Real-time CPU utilization %, individual core breakdown, and load average (1m/5m/15m).',
    icon: <Cpu className="w-5 h-5 text-cyan-400" />,
    defaultSize: '2x1',
  },
  {
    type: 'memory',
    title: 'Memory Allocation (Heap & RSS)',
    description: 'Process heap usage, resident physical RAM, buffer allocation, and system free memory.',
    icon: <HardDrive className="w-5 h-5 text-purple-400" />,
    defaultSize: '2x1',
  },
  {
    type: 'traffic',
    title: 'Traffic Ingress & Spike Detector',
    description: 'Requests per second, network throughput, active sockets, and automated anomaly detection.',
    icon: <Flame className="w-5 h-5 text-rose-400" />,
    defaultSize: '2x1',
  },
  {
    type: 'userAnalytics',
    title: 'Active Concurrent Users & Geo Traffic',
    description: 'Live active users, top HTTP endpoint paths, geographic country distribution, and devices.',
    icon: <Users className="w-5 h-5 text-emerald-400" />,
    defaultSize: '2x1',
  },
  {
    type: 'redisHealth',
    title: 'Redis L1 Cache Performance',
    description: 'Instantaneous ops/sec, cache hit ratio %, memory overhead, and active pub/sub channels.',
    icon: <Zap className="w-5 h-5 text-red-400" />,
    defaultSize: '1x1',
  },
  {
    type: 'latency',
    title: 'Response Latency Percentiles (P50/P95/P99)',
    description: 'Median, 95th and 99th percentile response latencies with SLA degradation alerts.',
    icon: <Timer className="w-5 h-5 text-amber-400" />,
    defaultSize: '1x1',
  },
  {
    type: 'errorRate',
    title: 'HTTP Error Rate & Fault Breakdown',
    description: 'Server 5xx vs client 4xx status distribution with availability percentage SLA.',
    icon: <ShieldAlert className="w-5 h-5 text-rose-400" />,
    defaultSize: '1x1',
  },
  {
    type: 'diskIo',
    title: 'NVMe Disk I/O & Storage Health',
    description: 'Disk read/write throughput (MB/s) and root filesystem storage capacity.',
    icon: <Disc className="w-5 h-5 text-cyan-400" />,
    defaultSize: '1x1',
  },
];

export const AddWidgetModal: React.FC<AddWidgetModalProps> = ({
  isOpen,
  onClose,
  onAdd,
  existingTypes,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-6 overflow-hidden max-h-[85vh] flex flex-col">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div>
            <h3 className="text-lg font-bold text-slate-100">Add Visual Widget</h3>
            <p className="text-xs text-slate-400">Select visual telemetry components to pin to your dashboard grid</p>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Catalog List */}
        <div className="flex-1 overflow-y-auto my-4 pr-1 space-y-2.5">
          {CATALOG.map((item) => {
            const isAdded = existingTypes.includes(item.type);
            return (
              <div
                key={item.type}
                className={`p-3 rounded-xl border flex items-center justify-between transition-all ${
                  isAdded
                    ? 'bg-slate-900/50 border-slate-800/80 opacity-75'
                    : 'bg-slate-800/60 hover:bg-slate-800 border-slate-700 hover:border-cyan-500/50'
                }`}
              >
                <div className="flex items-start space-x-3">
                  <div className="p-2 rounded-xl bg-slate-900 border border-slate-800 mt-0.5">
                    {item.icon}
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-100 flex items-center space-x-2">
                      <span>{item.title}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                        {item.defaultSize}
                      </span>
                    </h4>
                    <p className="text-xs text-slate-400 mt-0.5 max-w-lg">{item.description}</p>
                  </div>
                </div>

                <button
                  onClick={() => {
                    onAdd(item.type);
                    onClose();
                  }}
                  className={`flex items-center space-x-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    isAdded
                      ? 'bg-slate-800 text-slate-400 hover:bg-cyan-600 hover:text-white'
                      : 'bg-cyan-600 hover:bg-cyan-500 text-white shadow-md'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAdded ? 'Add Duplicate' : 'Add Widget'}</span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-800 flex justify-end">
          <button onClick={onClose} className="px-4 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-medium">
            Done
          </button>
        </div>

      </div>
    </div>
  );
};
