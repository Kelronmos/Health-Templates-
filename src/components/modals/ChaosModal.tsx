import React, { useState } from 'react';
import { Flame, Cpu, HardDrive, AlertTriangle, RotateCcw, X, ShieldAlert } from 'lucide-react';

interface ChaosModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInject: (type: 'traffic' | 'cpu' | 'memory' | 'error' | 'clear', durationSec: number) => void;
  chaosRemainingSec: number;
}

export const ChaosModal: React.FC<ChaosModalProps> = ({
  isOpen,
  onClose,
  onInject,
  chaosRemainingSec,
}) => {
  const [duration, setDuration] = useState<number>(20);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-6 overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-xl bg-rose-500/20 text-rose-400">
              <Flame className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-100">Chaos Monkey & Stress Simulator</h3>
              <p className="text-xs text-slate-400">Trigger simulated anomalies to test live alerts & Redis caching</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Active Chaos Status Banner */}
        {chaosRemainingSec > 0 && (
          <div className="my-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-between">
            <div className="flex items-center space-x-2 text-rose-300 text-xs font-bold">
              <ShieldAlert className="w-4 h-4 animate-bounce" />
              <span>Stress Simulation Active ({chaosRemainingSec}s remaining)</span>
            </div>
            <button
              onClick={() => onInject('clear', 0)}
              className="px-2.5 py-1 rounded bg-rose-500 hover:bg-rose-600 text-white text-xs font-semibold"
            >
              Halt Now
            </button>
          </div>
        )}

        {/* Duration Slider */}
        <div className="my-4">
          <div className="flex justify-between text-xs text-slate-300 mb-1.5 font-medium">
            <span>Simulation Duration:</span>
            <span className="font-mono text-cyan-400 font-bold">{duration} seconds</span>
          </div>
          <input
            type="range"
            min={5}
            max={60}
            step={5}
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
            className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
          />
        </div>

        {/* Chaos Triggers Grid */}
        <div className="grid grid-cols-2 gap-3 my-4">
          <button
            onClick={() => {
              onInject('traffic', duration);
              onClose();
            }}
            className="p-3 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 hover:border-rose-500/50 flex flex-col text-left transition-all group"
          >
            <div className="flex items-center justify-between w-full mb-1">
              <span className="text-xs font-bold text-slate-200 group-hover:text-rose-400">Traffic Surge</span>
              <Flame className="w-4 h-4 text-rose-400" />
            </div>
            <p className="text-[11px] text-slate-400">Spike ingress to ~550 req/s to trigger critical traffic alert</p>
          </button>

          <button
            onClick={() => {
              onInject('cpu', duration);
              onClose();
            }}
            className="p-3 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 hover:border-amber-500/50 flex flex-col text-left transition-all group"
          >
            <div className="flex items-center justify-between w-full mb-1">
              <span className="text-xs font-bold text-slate-200 group-hover:text-amber-400">CPU Load Spike</span>
              <Cpu className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-[11px] text-slate-400">Drive CPU cores to ~95% load, testing thermal and event lag</p>
          </button>

          <button
            onClick={() => {
              onInject('memory', duration);
              onClose();
            }}
            className="p-3 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 hover:border-purple-500/50 flex flex-col text-left transition-all group"
          >
            <div className="flex items-center justify-between w-full mb-1">
              <span className="text-xs font-bold text-slate-200 group-hover:text-purple-400">Memory Pressure</span>
              <HardDrive className="w-4 h-4 text-purple-400" />
            </div>
            <p className="text-[11px] text-slate-400">Fill process heap to ~88% to test GC alerts and memory limits</p>
          </button>

          <button
            onClick={() => {
              onInject('error', duration);
              onClose();
            }}
            className="p-3 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 hover:border-rose-500/50 flex flex-col text-left transition-all group"
          >
            <div className="flex items-center justify-between w-full mb-1">
              <span className="text-xs font-bold text-slate-200 group-hover:text-rose-400">5xx Error Spike</span>
              <AlertTriangle className="w-4 h-4 text-rose-400" />
            </div>
            <p className="text-[11px] text-slate-400">Simulate backend upstream failure with 8% HTTP 500 error rate</p>
          </button>
        </div>

        {/* Clear Actions */}
        <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
          <button
            onClick={() => {
              onInject('clear', 0);
              onClose();
            }}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Normal Baseline</span>
          </button>

          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold"
          >
            Done
          </button>
        </div>

      </div>
    </div>
  );
};
