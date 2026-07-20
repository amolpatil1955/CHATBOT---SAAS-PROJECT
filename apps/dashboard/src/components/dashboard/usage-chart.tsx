'use client';

import { useId, useRef, useState } from 'react';

import type { UsagePoint } from '@/lib/mock-data';

import { formatNumber } from '@/lib/format';

interface UsageChartProps {
  data: UsagePoint[];
}

export function UsageChart({ data }: UsageChartProps) {
  const gradientId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  const count = data.length;
  const peak = data.reduce((max, point) => Math.max(max, point.value), 0);
  const yMax = peak * 1.15 || 1;

  const px = (index: number) => (count > 1 ? (index / (count - 1)) * 100 : 0);
  const py = (value: number) => 100 - (value / yMax) * 100;

  const line = data
    .map((point, i) => `${i === 0 ? 'M' : 'L'}${px(i)},${py(point.value)}`)
    .join(' ');
  const area = `${line} L100,100 L0,100 Z`;
  const gridLines = [0, 25, 50, 75, 100];

  function handleMove(event: React.PointerEvent<HTMLDivElement>) {
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = (event.clientX - rect.left) / rect.width;
    const index = Math.max(0, Math.min(count - 1, Math.round(ratio * (count - 1))));
    setHover(index);
  }

  const active = hover !== null ? data[hover] : undefined;
  const tickIndexes = [
    0,
    Math.round(count * 0.25),
    Math.round(count * 0.5),
    Math.round(count * 0.75),
    count - 1,
  ];

  return (
    <div>
      <div
        ref={wrapRef}
        className="relative h-56 w-full touch-none"
        onPointerMove={handleMove}
        onPointerLeave={() => setHover(null)}
      >
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="h-full w-full overflow-visible"
          aria-hidden
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--chart-1)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="var(--chart-1)" stopOpacity="0" />
            </linearGradient>
          </defs>

          {gridLines.map((y) => (
            <line
              key={y}
              x1="0"
              x2="100"
              y1={y}
              y2={y}
              stroke="var(--chart-grid)"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          ))}

          <path d={area} fill={`url(#${gradientId})`} />
          <path
            d={line}
            fill="none"
            stroke="var(--chart-1)"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />

          {hover !== null && active && (
            <line
              x1={px(hover)}
              x2={px(hover)}
              y1="0"
              y2="100"
              stroke="var(--chart-1)"
              strokeWidth="1"
              strokeDasharray="3 3"
              opacity="0.55"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>

        {/* Hover marker + tooltip (HTML, so it never distorts with the stretched viewBox). */}
        {hover !== null && active && (
          <>
            <span
              className="bg-chart-1 border-background pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2"
              style={{ left: `${px(hover)}%`, top: `${py(active.value)}%` }}
            />
            <div
              className="bg-popover text-popover-foreground pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+12px)] rounded-lg border px-2.5 py-1.5 text-xs shadow-md"
              style={{
                left: `${Math.min(88, Math.max(12, px(hover)))}%`,
                top: `${py(active.value)}%`,
              }}
            >
              <div className="font-semibold tabular-nums">{formatNumber(active.value)}</div>
              <div className="text-muted-foreground">{active.date}</div>
            </div>
          </>
        )}
      </div>

      <div className="text-muted-foreground mt-3 flex justify-between px-0.5 text-[11px]">
        {tickIndexes.map((index, i) => (
          <span key={`${index}-${i}`}>{data[index]?.date}</span>
        ))}
      </div>
    </div>
  );
}
