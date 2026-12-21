import { useId, type ReactNode } from 'react';

function clamp(value: number) {
  return Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
}

export function Sparkline({
  values,
  color = '#8b8cff',
  height = 44,
  className = '',
}: {
  values: number[];
  color?: string;
  height?: number;
  className?: string;
}) {
  const gradientId = useId().replace(/:/g, '');
  const points = values.length > 0 ? values : [0, 0];
  const max = Math.max(...points, 1);
  const coords = points.map((value, index) => {
    const x = points.length === 1 ? 0 : (index / (points.length - 1)) * 100;
    const y = 32 - (Math.max(0, value) / max) * 27;
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });
  const line = `M ${coords.join(' L ')}`;
  const area = points.length > 1 ? `${line} L 100,34 L 0,34 Z` : '';

  return (
    <svg
      className={`sparkline ${className}`}
      viewBox="0 0 100 34"
      preserveAspectRatio="none"
      style={{ height }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`spark-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.34" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {area && <path d={area} fill={`url(#spark-${gradientId})`} />}
      <path d={line} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
      {points.length > 1 && (
        <circle cx="100" cy={coords[coords.length - 1].split(',')[1]} r="1.8" fill={color} />
      )}
    </svg>
  );
}

export function RadialGauge({
  value,
  size = 150,
  stroke = 11,
  from = '#8b8cff',
  to = '#43d9c4',
  label,
  sublabel,
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  from?: string;
  to?: string;
  label?: string;
  sublabel?: string;
  children?: ReactNode;
}) {
  const gradientId = useId().replace(/:/g, '');
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamp(value) / 100);
  const center = size / 2;

  return (
    <div className="gauge" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <defs>
          <linearGradient id={`gauge-${gradientId}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={from} />
            <stop offset="100%" stopColor={to} />
          </linearGradient>
        </defs>
        <circle cx={center} cy={center} r={radius} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={stroke} />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={`url(#gauge-${gradientId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${center} ${center})`}
          className="gauge__arc"
        />
      </svg>
      <div className="gauge__center">
        {children || (
          <>
            <strong>{label}</strong>
            {sublabel && <span>{sublabel}</span>}
          </>
        )}
      </div>
    </div>
  );
}

export function ProgressBar({ value, tone = 'accent' }: { value: number; tone?: 'accent' | 'good' | 'warn' | 'bad' }) {
  return (
    <div className="progress" role="progressbar" aria-valuenow={Math.round(clamp(value))} aria-valuemin={0} aria-valuemax={100}>
      <div className={`progress__fill progress__fill--${tone}`} style={{ width: `${clamp(value)}%` }} />
    </div>
  );
}

export function CoreBars({ values }: { values: number[] }) {
  if (!values.length) return <p className="muted">Per-core data unavailable.</p>;
  return (
    <div className="core-bars">
      {values.map((value, index) => (
        <div className="core-bar" key={index} title={`Core ${index + 1}: ${Math.round(value)}%`}>
          <div className="core-bar__track">
            <div className="core-bar__fill" style={{ height: `${clamp(value)}%` }} />
          </div>
          <span>{index + 1}</span>
        </div>
      ))}
    </div>
  );
}
