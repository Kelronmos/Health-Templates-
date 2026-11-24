import React from 'react';

interface BarItem {
  label: string;
  value: number;
  secondaryValue?: string | number;
  color?: string;
  percentage?: number;
}

interface BarMetricChartProps {
  items: BarItem[];
  maxValue?: number;
  height?: number;
  unit?: string;
}

export const BarMetricChart: React.FC<BarMetricChartProps> = ({
  items,
  maxValue,
  height = 140,
  unit = '',
}) => {
  const max = maxValue || Math.max(...items.map((i) => i.value), 1);

  return (
    <div style={{ minHeight: height }} className="w-full flex flex-col justify-center space-y-2 py-1">
      {items.map((item, idx) => {
        const pct = item.percentage !== undefined ? item.percentage : Math.min(100, Math.round((item.value / max) * 100));
        const barColor = item.color || '#06b6d4';

        return (
          <div key={idx} className="flex flex-col space-y-0.5">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-slate-300 font-medium truncate max-w-[200px]">{item.label}</span>
              <div className="flex items-center space-x-2">
                {item.secondaryValue !== undefined && (
                  <span className="text-[11px] text-slate-500">{item.secondaryValue}</span>
                )}
                <span className="text-slate-200 font-bold">
                  {typeof item.value === 'number' && !Number.isInteger(item.value)
                    ? item.value.toFixed(1)
                    : item.value}
                  {unit}
                </span>
              </div>
            </div>

            <div className="w-full h-2 bg-slate-800/80 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500 ease-out"
                style={{
                  width: `${pct}%`,
                  backgroundColor: barColor,
                  boxShadow: `0 0 8px ${barColor}40`,
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};
