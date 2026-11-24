import React, { useState } from 'react';
import { ChartType, WidgetConfig, WidgetSize } from '../../types/dashboard.js';
import { Settings2, X, Sliders, Palette } from 'lucide-react';

interface WidgetConfigModalProps {
  widget: WidgetConfig | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (id: string, updates: Partial<WidgetConfig>) => void;
}

export const WidgetConfigModal: React.FC<WidgetConfigModalProps> = ({
  widget,
  isOpen,
  onClose,
  onSave,
}) => {
  if (!isOpen || !widget) return null;

  const [title, setTitle] = useState(widget.title);
  const [size, setSize] = useState<WidgetSize>(widget.size);
  const [chartType, setChartType] = useState<ChartType>(widget.chartType);
  const [colorScheme, setColorScheme] = useState(widget.colorScheme);
  const [warningThreshold, setWarningThreshold] = useState(widget.warningThreshold || 75);
  const [criticalThreshold, setCriticalThreshold] = useState(widget.criticalThreshold || 90);

  const handleSave = () => {
    onSave(widget.id, {
      title,
      size,
      chartType,
      colorScheme,
      warningThreshold,
      criticalThreshold,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-6 overflow-hidden">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-400">
              <Settings2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-100">Configure Widget</h3>
              <p className="text-xs text-slate-400">{widget.type.toUpperCase()} Visual Settings</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Fields */}
        <div className="space-y-4 my-4 text-xs">
          {/* Title */}
          <div>
            <label className="block text-slate-300 font-semibold mb-1">Widget Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 focus:outline-none focus:border-cyan-500 font-medium"
            />
          </div>

          {/* Size */}
          <div>
            <label className="block text-slate-300 font-semibold mb-1">Card Dimensions</label>
            <div className="grid grid-cols-3 gap-2">
              {(['1x1', '2x1', '2x2'] as WidgetSize[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSize(s)}
                  className={`py-2 px-3 rounded-lg border font-mono font-bold transition-all ${
                    size === s
                      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500'
                      : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {s === '1x1' ? '1x1 Compact' : s === '2x1' ? '2x1 Wide' : '2x2 Full'}
                </button>
              ))}
            </div>
          </div>

          {/* Chart Style */}
          <div>
            <label className="block text-slate-300 font-semibold mb-1">Visual Representation</label>
            <div className="grid grid-cols-3 gap-2">
              {(['spline', 'gauge', 'bar'] as ChartType[]).map((ct) => (
                <button
                  key={ct}
                  type="button"
                  onClick={() => setChartType(ct)}
                  className={`py-2 px-3 rounded-lg border capitalize font-semibold transition-all ${
                    chartType === ct
                      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500'
                      : 'bg-slate-800/80 text-slate-400 border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {ct === 'spline' ? 'Spline Area' : ct === 'gauge' ? 'Radial Gauge' : 'Histogram Bar'}
                </button>
              ))}
            </div>
          </div>

          {/* Color Palette */}
          <div>
            <label className="block text-slate-300 font-semibold mb-1">Color Theme</label>
            <div className="flex space-x-2">
              {(['cyan', 'purple', 'emerald', 'amber', 'rose'] as const).map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => setColorScheme(col)}
                  className={`flex-1 py-1.5 rounded-lg border text-[11px] font-bold capitalize transition-all ${
                    colorScheme === col
                      ? 'border-white text-white shadow-md'
                      : 'border-slate-800 text-slate-400'
                  }`}
                  style={{
                    backgroundColor:
                      col === 'cyan'
                        ? '#0891b2'
                        : col === 'purple'
                        ? '#9333ea'
                        : col === 'emerald'
                        ? '#059669'
                        : col === 'amber'
                        ? '#d97706'
                        : '#e11d48',
                  }}
                >
                  {col}
                </button>
              ))}
            </div>
          </div>

          {/* Thresholds */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-amber-400 font-semibold mb-1">Warning Threshold</label>
              <input
                type="number"
                value={warningThreshold}
                onChange={(e) => setWarningThreshold(Number(e.target.value))}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-800 border border-amber-500/40 text-slate-100 font-mono"
              />
            </div>
            <div>
              <label className="block text-rose-400 font-semibold mb-1">Critical Threshold</label>
              <input
                type="number"
                value={criticalThreshold}
                onChange={(e) => setCriticalThreshold(Number(e.target.value))}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-800 border border-rose-500/40 text-slate-100 font-mono"
              />
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-800 flex items-center justify-end space-x-2">
          <button onClick={onClose} className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 font-medium">
            Cancel
          </button>
          <button onClick={handleSave} className="px-4 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold">
            Save Preferences
          </button>
        </div>

      </div>
    </div>
  );
};
