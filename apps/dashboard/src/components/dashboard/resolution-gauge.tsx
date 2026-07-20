import { formatNumber, formatPercent } from '@/lib/format';

interface ResolutionGaugeProps {
  value: number;
  resolved: number;
  total: number;
}

export function ResolutionGauge({ value, resolved, total }: ResolutionGaugeProps) {
  const size = 168;
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = circumference * value;

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" aria-hidden>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--muted)"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--chart-1)"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${filled} ${circumference}`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-semibold tabular-nums tracking-tight">
            {formatPercent(value)}
          </span>
          <span className="text-muted-foreground text-xs">resolved by AI</span>
        </div>
      </div>
      <p className="text-muted-foreground mt-4 text-sm">
        <span className="text-foreground font-medium tabular-nums">{formatNumber(resolved)}</span>{' '}
        of {formatNumber(total)} conversations
      </p>
    </div>
  );
}
