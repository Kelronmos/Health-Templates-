import React from 'react';

interface GaugeWidgetProps {
  value: number;
  min?: number;
  max?: number;
  unit?: string;
  title?: string;
  warningThreshold?: number;
  criticalThreshold?: number;
  size?: number;
}

export const GaugeWidget: React.FC<GaugeWidgetProps> = ({
  value,
  min = 0,
  max = 100,
  unit = '%',
  title = '',
  warningThreshold = 75,
  criticalThreshold = 90,
  size = 180,
}) => {
  const clampedVal = Math.min(max, Math.max(min, value));
  const percentage = (clampedVal - min) / (max - min);

  // Gauge arc spanning 240 degrees (from 150deg to 390deg)
  const strokeWidth = 14;
  const radius = (size - strokeWidth * 2) / 2;
  const center = size / 2;

  const totalAngle = 240;
  const startAngle = 150;
  const angle = startAngle + percentage * totalAngle;

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const getCoordinates = (ang: number) => ({
    x: center + radius * Math.cos(toRad(ang)),
    y: center + radius * Math.sin(toRad(ang)),
  });

  const pStart = getCoordinates(startAngle);
  const pEnd = getCoordinates(startAngle + totalAngle);
  const pCurrent = getCoordinates(angle);

  const bgLargeArc = totalAngle > 180 ? 1 : 0;
  const currentAngleSpan = percentage * totalAngle;
  const currLargeArc = currentAngleSpan > 180 ? 1 : 0;

  const backgroundArcD = `M ${pStart.x} ${pStart.y} A ${radius} ${radius} 0 ${bgLargeArc} 1 ${pEnd.x} ${pEnd.y}`;
  const valueArcD =
    currentAngleSpan > 0
      ? `M ${pStart.x} ${pStart.y} A ${radius} ${radius} 0 ${currLargeArc} 1 ${pCurrent.x} ${pCurrent.y}`
      : '';

  // Determine color based on threshold
  let strokeColor = '#06b6d4'; // cyan
  let statusBadge = 'NORMAL';
  let badgeColor = 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20';

  if (clampedVal >= criticalThreshold) {
    strokeColor = '#ef4444'; // red
    statusBadge = 'CRITICAL';
    badgeColor = 'bg-rose-500/20 text-rose-400 border-rose-500/40 animate-pulse';
  } else if (clampedVal >= warningThreshold) {
    strokeColor = '#f59e0b'; // amber
    statusBadge = 'WARNING';
    badgeColor = 'bg-amber-500/20 text-amber-400 border-amber-500/30';
  }

  return (
    <div className="flex flex-col items-center justify-center p-2 select-none">
      <div className="relative" style={{ width: size, height: size * 0.85 }}>
        <svg width={size} height={size} className="overflow-visible">
          {/* Background track */}
          <path
            d={backgroundArcD}
            fill="none"
            stroke="#1e293b"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />

          {/* Active value arc */}
          {valueArcD && (
            <path
              d={valueArcD}
              fill="none"
              stroke={strokeColor}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              className="transition-all duration-300 ease-out"
            />
          )}

          {/* Warning marker tick */}
          {warningThreshold && (
            <circle
              cx={getCoordinates(startAngle + ((warningThreshold - min) / (max - min)) * totalAngle).x}
              cy={getCoordinates(startAngle + ((warningThreshold - min) / (max - min)) * totalAngle).y}
              r="2.5"
              fill="#fbbf24"
            />
          )}

          {/* Critical marker tick */}
          {criticalThreshold && (
            <circle
              cx={getCoordinates(startAngle + ((criticalThreshold - min) / (max - min)) * totalAngle).x}
              cy={getCoordinates(startAngle + ((criticalThreshold - min) / (max - min)) * totalAngle).y}
              r="2.5"
              fill="#f43f5e"
            />
          )}
        </svg>

        {/* Center Text Metrics */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-4">
          <div className="text-3xl font-extrabold tracking-tight font-mono text-slate-100">
            {value.toFixed(1)}
            <span className="text-sm font-normal text-slate-400 ml-0.5">{unit}</span>
          </div>
          {title && <span className="text-xs text-slate-400 font-medium mt-0.5">{title}</span>}
          <div
            className={`mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider border ${badgeColor}`}
          >
            {statusBadge}
          </div>
        </div>
      </div>

      <div className="w-full flex justify-between px-6 text-[10px] font-mono text-slate-500">
        <span>{min}{unit}</span>
        <span>{max}{unit}</span>
      </div>
    </div>
  );
};
