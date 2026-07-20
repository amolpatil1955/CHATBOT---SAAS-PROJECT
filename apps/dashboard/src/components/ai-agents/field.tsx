import { cn, Label } from '@chatbot-pro/ui';

import type { ReactNode } from 'react';

/** Label + optional hint stacked above a control. Used across the editor. */
export function Field({
  label,
  hint,
  htmlFor,
  children,
  className,
}: {
  label: string;
  hint?: string | undefined;
  htmlFor?: string | undefined;
  children: ReactNode;
  className?: string | undefined;
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {hint && <p className="text-muted-foreground text-xs leading-relaxed">{hint}</p>}
      <div className={hint ? 'mt-0.5' : undefined}>{children}</div>
    </div>
  );
}

/** Inline row: label + description on the left, control on the right. */
export function ToggleRow({
  label,
  description,
  children,
  className,
}: {
  label: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center justify-between gap-4', className)}>
      <div className="flex flex-col">
        <span className="text-sm font-medium">{label}</span>
        {description && <span className="text-muted-foreground text-xs">{description}</span>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
