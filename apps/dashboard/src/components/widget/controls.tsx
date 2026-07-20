'use client';

import { Badge, cn, Input, Label, Slider, Switch } from '@chatbot-pro/ui';
import { ChevronDown, Lock } from 'lucide-react';
import {
  cloneElement,
  isValidElement,
  useId,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';

/** Small form primitives shared by the Widget Builder's settings panel. */

/**
 * A labelled field. The label is bound to the control via a generated id, so it
 * is announced by screen readers and clicking it focuses the input. Pass a
 * function child to receive the id when the control needs it explicitly;
 * otherwise the single child element is cloned with it.
 */
export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode | ((id: string) => ReactNode);
}) {
  const id = useId();
  const control =
    typeof children === 'function'
      ? children(id)
      : isValidElement(children)
        ? cloneElement(children as ReactElement<{ id?: string }>, { id })
        : children;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id} className="text-xs font-medium">
          {label}
        </Label>
        {hint ? <span className="text-muted-foreground text-[11px]">{hint}</span> : null}
      </div>
      {control}
    </div>
  );
}

/**
 * A row of mutually exclusive choices. Buttons rather than a native radio group,
 * so it carries `role="radiogroup"` + `aria-checked` to stay announceable — a
 * plain <label> can't name a group of buttons.
 */
export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled = false,
  columns = 2,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  disabled?: boolean;
  columns?: 2 | 3 | 4;
}) {
  const labelId = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <span id={labelId} className="text-xs font-medium">
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className={cn(
          'grid gap-1.5',
          columns === 2 && 'grid-cols-2',
          columns === 3 && 'grid-cols-3',
          columns === 4 && 'grid-cols-4',
        )}
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              'rounded-md border px-2 py-1.5 text-xs font-medium transition-colors disabled:opacity-50',
              value === option.value
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-border text-muted-foreground hover:bg-accent',
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ColorField({
  label,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  // The hex field keeps its own text so the merchant can type through
  // intermediate states ("#4f4"). Only complete hex commits upward — the server
  // rejects anything else, and a partial value must not clobber the real one.
  const [text, setText] = useState(value);
  const [editing, setEditing] = useState(false);

  return (
    <Field label={label}>
      {(id) => (
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={value}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
            className="size-9 shrink-0 cursor-pointer rounded-md border disabled:opacity-50"
            aria-label={`${label} picker`}
          />
          <Input
            id={id}
            value={editing ? text : value}
            disabled={disabled}
            onFocus={() => {
              setText(value);
              setEditing(true);
            }}
            onBlur={() => setEditing(false)}
            onChange={(e) => {
              const next = e.target.value;
              setText(next);
              if (/^#[0-9a-fA-F]{6}$/.test(next)) onChange(next);
            }}
            className="h-9 font-mono text-xs"
            maxLength={7}
          />
        </div>
      )}
    </Field>
  );
}

export function SliderField({
  label,
  value,
  min,
  max,
  step = 1,
  unit = 'px',
  onChange,
  disabled = false,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  return (
    // Slider forwards unknown props to its inner range input, so Field's
    // generated id lands on the real control and the label binds to it.
    <Field label={label} hint={`${value}${unit}`}>
      <Slider
        value={value}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onValueChange={onChange}
      />
    </Field>
  );
}

export function ToggleField({
  label,
  description,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="flex items-center justify-between gap-3">
      <span className="flex flex-col">
        <span className="text-xs font-medium">{label}</span>
        {description ? (
          <span className="text-muted-foreground text-[11px]">{description}</span>
        ) : null}
      </span>
      <Switch checked={checked} disabled={disabled} onCheckedChange={onChange} aria-label={label} />
    </label>
  );
}

/**
 * A collapsible settings group. Collapsed by default except the first few — the
 * panel is long, and a wall of open sections is exactly the UX being fixed here.
 */
export function Section({
  title,
  icon,
  description,
  premium = false,
  locked = false,
  defaultOpen = false,
  children,
}: {
  title: string;
  icon: ReactNode;
  description?: string;
  premium?: boolean;
  locked?: boolean;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="bg-card overflow-hidden rounded-lg border">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className="hover:bg-accent/50 flex w-full items-center gap-2.5 px-3.5 py-3 text-left transition-colors"
      >
        <span className="text-muted-foreground shrink-0">{icon}</span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex items-center gap-1.5 text-sm font-semibold">
            {title}
            {premium ? (
              <Badge variant="secondary" className="h-4 gap-0.5 px-1.5 text-[9px] font-medium">
                {locked ? <Lock className="size-2" /> : null} Premium
              </Badge>
            ) : null}
          </span>
          {description ? (
            <span className="text-muted-foreground truncate text-[11px]">{description}</span>
          ) : null}
        </span>
        <ChevronDown
          className={cn(
            'text-muted-foreground size-4 shrink-0 transition-transform',
            open && 'rotate-180',
          )}
        />
      </button>
      {open ? (
        <div className="relative flex flex-col gap-4 border-t px-3.5 py-4">
          {children}
          {locked ? <LockedOverlay /> : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Visual lock for premium sections on the Free plan. Cosmetic only — the real
 * boundary is server-side in `updateDashboardWidget`, which refuses to persist a
 * theme for free plans regardless of what the client sends.
 */
function LockedOverlay() {
  return (
    <div className="bg-background/60 absolute inset-0 z-10 flex items-center justify-center backdrop-blur-[2px]">
      <a
        href="/billing"
        className="bg-card hover:bg-accent flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-sm transition-colors"
      >
        <Lock className="size-3" /> Upgrade to customize
      </a>
    </div>
  );
}
