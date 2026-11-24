import React, { useState } from 'react';

interface DataPoint {
  timestamp: number;
  value: number;
}

interface AreaSplineChartProps {
  data: DataPoint[];
  color?: 'cyan' | 'purple' | 'emerald' | 'amber' | 'rose';
  unit?: string;
  height?: number;
  warningThreshold?: number;
  criticalThreshold?: number;
  showMinMaxAvg?: boolean;
}

const COLOR_MAP = {
  cyan: {
    stroke: '#06b6d4',
    fillStart: 'rgba(6, 182, 212, 0.4)',
    fillEnd: 'rgba(6, 182, 212, 0.0)',
    dot: '#22d3ee',
  },
  purple: {
    stroke: '#a855f7',
    fillStart: 'rgba(168, 85, 247, 0.4)',
    fillEnd: 'rgba(168, 85, 247, 0.0)',
    dot: '#c084fc',
  },
  emerald: {
    stroke: '#10b981',
    fillStart: 'rgba(16, 185, 129, 0.4)',
    fillEnd: 'rgba(16, 185, 129, 0.0)',
    dot: '#34d399',
  },
  amber: {
    stroke: '#f59e0b',
    fillStart: 'rgba(245, 158, 11, 0.4)',
    fillEnd: 'rgba(245, 158, 11, 0.0)',
    dot: '#fbbf24',
  },
  rose: {
    stroke: '#f43f5e',
    fillStart: 'rgba(244, 63, 94, 0.4)',
    fillEnd: 'rgba(244, 63, 94, 0.0)',
    dot: '#fb7185',
  },
};

export const AreaSplineChart: React.FC<AreaSplineChartProps> = ({
  data,
  color = 'cyan',
  unit = '',
  height = 140,
  warningThreshold,
  criticalThreshold,
  showMinMaxAvg = true,
}) => {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  if (!data || data.length < 2) {
    return (
      <div style={{ height }} className="flex items-center justify-center text-xs text-slate-500">
        Streaming telemetry samples...
      </div>
    );
  }

  const values = data.map((d) => d.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const avgVal = values.reduce((a, b) => a + b, 0) / values.length;

  // Set chart Y scale with buffer
  const yMin = Math.max(0, Math.floor(minVal * 0.85));
  let yMax = Math.ceil(maxVal * 1.15);
  if (criticalThreshold && criticalThreshold > yMax) yMax = Math.ceil(criticalThreshold * 1.1);
  if (yMax <= yMin) yMax = yMin + 10;

  const width = 500;
  const padding = { top: 12, right: 12, bottom: 20, left: 36 };
  const graphWidth = width - padding.left - padding.right;
  const graphHeight = height - padding.top - padding.bottom;

  const getX = (index: number) => padding.left + (index / (data.length - 1)) * graphWidth;
  const getY = (val: number) => padding.top + graphHeight - ((val - yMin) / (yMax - yMin)) * graphHeight;

  // Generate smooth SVG Catmull-Rom or cubic bezier spline path
  const points = data.map((d, i) => ({ x: getX(i), y: getY(d.value) }));
  let pathD = `M ${points[0].x} ${points[0].y}`;

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = i > 0 ? points[i - 1] : points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = i < points.length - 2 ? points[i + 2] : p2;

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    pathD += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
  }

  const areaD = `${pathD} L ${points[points.length - 1].x} ${padding.top + graphHeight} L ${points[0].x} ${padding.top + graphHeight} Z`;

  const theme = COLOR_MAP[color];
  const hoveredPoint = hoverIndex !== null ? data[hoverIndex] : null;

  return (
    <div className="w-full flex flex-col select-none">
      {/* Top Quick Stats Bar */}
      {showMinMaxAvg && (
        <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1 px-1 font-mono">
          <div className="flex gap-3">
            <span>
              MIN: <strong className="text-slate-200">{minVal.toFixed(1)}{unit}</strong>
            </span>
            <span>
              AVG: <strong className="text-slate-200">{avgVal.toFixed(1)}{unit}</strong>
            </span>
            <span>
              MAX: <strong className="text-slate-200">{maxVal.toFixed(1)}{unit}</strong>
            </span>
          </div>
          {hoveredPoint && (
            <div className="text-cyan-400 font-medium">
              {new Date(hoveredPoint.timestamp).toLocaleTimeString()} : {hoveredPoint.value.toFixed(1)}{unit}
            </div>
          )}
        </div>
      )}

      {/* SVG Canvas */}
      <div className="relative w-full overflow-hidden" style={{ height }}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full"
          preserveAspectRatio="none"
          onMouseLeave={() => setHoverIndex(null)}
        >
          <defs>
            <linearGradient id={`grad-${color}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={theme.fillStart} />
              <stop offset="100%" stopColor={theme.fillEnd} />
            </linearGradient>
          </defs>

          {/* Background Grid Lines */}
          <line
            x1={padding.left}
            y1={padding.top}
            x2={width - padding.right}
            y2={padding.top}
            stroke="#1e293b"
            strokeDasharray="3 3"
          />
          <line
            x1={padding.left}
            y1={padding.top + graphHeight / 2}
            x2={width - padding.right}
            y2={padding.top + graphHeight / 2}
            stroke="#1e293b"
            strokeDasharray="3 3"
          />
          <line
            x1={padding.left}
            y1={padding.top + graphHeight}
            x2={width - padding.right}
            y2={padding.top + graphHeight}
            stroke="#334155"
          />

          {/* Y-Axis Labels */}
          <text x={padding.left - 6} y={padding.top + 4} textAnchor="end" className="text-[9px] fill-slate-500 font-mono">
            {yMax}
          </text>
          <text
            x={padding.left - 6}
            y={padding.top + graphHeight / 2 + 3}
            textAnchor="end"
            className="text-[9px] fill-slate-500 font-mono"
          >
            {Math.round((yMax + yMin) / 2)}
          </text>
          <text
            x={padding.left - 6}
            y={padding.top + graphHeight}
            textAnchor="end"
            className="text-[9px] fill-slate-500 font-mono"
          >
            {yMin}
          </text>

          {/* Warning Threshold Line */}
          {warningThreshold && warningThreshold >= yMin && warningThreshold <= yMax && (
            <g>
              <line
                x1={padding.left}
                y1={getY(warningThreshold)}
                x2={width - padding.right}
                y2={getY(warningThreshold)}
                stroke="#f59e0b"
                strokeWidth="1"
                strokeDasharray="4 2"
              />
              <text
                x={width - padding.right - 2}
                y={getY(warningThreshold) - 3}
                textAnchor="end"
                className="text-[8px] fill-amber-400 font-mono"
              >
                WARN {warningThreshold}{unit}
              </text>
            </g>
          )}

          {/* Critical Threshold Line */}
          {criticalThreshold && criticalThreshold >= yMin && criticalThreshold <= yMax && (
            <g>
              <line
                x1={padding.left}
                y1={getY(criticalThreshold)}
                x2={width - padding.right}
                y2={getY(criticalThreshold)}
                stroke="#ef4444"
                strokeWidth="1.2"
                strokeDasharray="4 2"
              />
              <text
                x={width - padding.right - 2}
                y={getY(criticalThreshold) - 3}
                textAnchor="end"
                className="text-[8px] fill-rose-400 font-mono font-bold"
              >
                CRIT {criticalThreshold}{unit}
              </text>
            </g>
          )}

          {/* Area Fill */}
          <path d={areaD} fill={`url(#grad-${color})`} />

          {/* Spline Stroke Line */}
          <path d={pathD} fill="none" stroke={theme.stroke} strokeWidth="2" strokeLinecap="round" />

          {/* Current Latest Point Marker */}
          {points.length > 0 && (
            <circle
              cx={points[points.length - 1].x}
              cy={points[points.length - 1].y}
              r="3.5"
              fill={theme.dot}
              stroke="#0f172a"
              strokeWidth="2"
              className="animate-pulse"
            />
          )}

          {/* Hover Crosshair Marker */}
          {hoverIndex !== null && points[hoverIndex] && (
            <g>
              <line
                x1={points[hoverIndex].x}
                y1={padding.top}
                x2={points[hoverIndex].x}
                y2={padding.top + graphHeight}
                stroke="#94a3b8"
                strokeWidth="1"
                strokeDasharray="2 2"
              />
              <circle
                cx={points[hoverIndex].x}
                cy={points[hoverIndex].y}
                r="4.5"
                fill="#ffffff"
                stroke={theme.stroke}
                strokeWidth="2.5"
              />
            </g>
          )}

          {/* Mouse Catch Rectangles */}
          {data.map((_, idx) => {
            const segW = graphWidth / data.length;
            const x = padding.left + idx * segW;
            return (
              <rect
                key={idx}
                x={x}
                y={padding.top}
                width={segW}
                height={graphHeight}
                fill="transparent"
                onMouseEnter={() => setHoverIndex(idx)}
                className="cursor-crosshair"
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
};
