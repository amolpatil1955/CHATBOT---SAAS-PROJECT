'use client';

import * as React from 'react';

import { cn } from '../../lib/utils';

interface SliderProps extends Omit<React.ComponentProps<'input'>, 'value' | 'onChange' | 'type'> {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onValueChange?: (value: number) => void;
}

/**
 * Single-value slider. A native range input (transparent, on top) drives the
 * interaction and accessibility; the track/fill/thumb below are purely visual,
 * so it stays crisp and theme-aware without any custom pseudo-element CSS.
 */
function Slider({
  className,
  value,
  min = 0,
  max = 100,
  step = 1,
  onValueChange,
  disabled,
  ...props
}: SliderProps) {
  const percent = max === min ? 0 : ((value - min) / (max - min)) * 100;

  return (
    <div
      data-slot="slider"
      className={cn(
        'relative flex h-5 w-full touch-none items-center',
        disabled && 'opacity-50',
        className,
      )}
    >
      <div className="bg-muted relative h-1.5 w-full overflow-hidden rounded-full">
        <div
          className="bg-primary absolute inset-y-0 left-0 rounded-full"
          style={{ width: `${percent}%` }}
        />
      </div>
      <span
        aria-hidden
        className="border-primary bg-background pointer-events-none absolute size-4 -translate-x-1/2 rounded-full border-2 shadow-sm transition-[left]"
        style={{ left: `${percent}%` }}
      />
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onValueChange?.(Number(event.target.value))}
        className="absolute inset-0 m-0 h-full w-full cursor-pointer appearance-none bg-transparent opacity-0 disabled:cursor-not-allowed"
        {...props}
      />
    </div>
  );
}

export { Slider };
