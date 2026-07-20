'use client';

import { cn, Slider } from '@chatbot-pro/ui';

const PRESETS: { label: string; value: number }[] = [
  { label: 'Precise', value: 0.2 },
  { label: 'Balanced', value: 0.5 },
  { label: 'Creative', value: 0.8 },
];

function toneFor(value: number): string {
  if (value <= 0.35) return 'Precise — deterministic, best for factual support.';
  if (value <= 0.7) return 'Balanced — reliable answers with a natural tone.';
  return 'Creative — more varied, expressive replies.';
}

export function TemperatureControl({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Temperature</span>
        <span className="bg-muted rounded-md px-2 py-0.5 font-mono text-xs tabular-nums">
          {value.toFixed(1)}
        </span>
      </div>

      <Slider value={value} min={0} max={1} step={0.1} onValueChange={onChange} />

      <div className="flex items-center gap-1.5">
        {PRESETS.map((preset) => {
          const active = Math.abs(preset.value - value) < 0.001;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => onChange(preset.value)}
              className={cn(
                'rounded-md border px-2.5 py-1 text-xs font-medium transition-colors',
                active
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border/70 text-muted-foreground hover:text-foreground hover:bg-accent',
              )}
            >
              {preset.label}
            </button>
          );
        })}
      </div>

      <p className="text-muted-foreground text-xs leading-relaxed">{toneFor(value)}</p>
    </div>
  );
}
