'use client';

import { cn, Input, Switch } from '@chatbot-pro/ui';
import { Check } from 'lucide-react';

import { Field, ToggleRow } from '@/components/ai-agents/field';
import { agentAccents, type AgentWidgetTheme, type WidgetPosition } from '@/lib/agents';

const POSITIONS: { value: WidgetPosition; label: string }[] = [
  { value: 'left', label: 'Bottom left' },
  { value: 'right', label: 'Bottom right' },
];

export function WidgetThemeEditor({
  value,
  onChange,
}: {
  value: AgentWidgetTheme;
  onChange: (patch: Partial<AgentWidgetTheme>) => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <Field label="Accent color" hint="Used for the launcher, header, and outgoing messages.">
        <div className="flex flex-wrap items-center gap-2">
          {agentAccents.map((accent) => {
            const active = value.accent.toLowerCase() === accent.hex.toLowerCase();
            return (
              <button
                key={accent.id}
                type="button"
                onClick={() => onChange({ accent: accent.hex })}
                aria-label={accent.label}
                aria-pressed={active}
                className={cn(
                  'flex size-8 items-center justify-center rounded-full text-white outline-none transition-transform',
                  'focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-2',
                  'focus-visible:ring-offset-background hover:scale-105',
                  active && 'ring-ring ring-offset-background ring-2 ring-offset-2',
                )}
                style={{ backgroundColor: accent.hex }}
              >
                {active && <Check className="size-4" strokeWidth={3} />}
              </button>
            );
          })}
        </div>
      </Field>

      <Field label="Widget position">
        <div className="bg-muted inline-flex rounded-lg p-1">
          {POSITIONS.map((position) => {
            const active = value.position === position.value;
            return (
              <button
                key={position.value}
                type="button"
                onClick={() => onChange({ position: position.value })}
                className={cn(
                  'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {position.label}
              </button>
            );
          })}
        </div>
      </Field>

      <Field label="Launcher label" hint="Short text shown next to the chat bubble.">
        <Input
          value={value.launcherLabel}
          onChange={(event) => onChange({ launcherLabel: event.target.value })}
          maxLength={24}
          placeholder="Chat with us"
        />
      </Field>

      <ToggleRow
        label="Show “Powered by ChatBot Pro”"
        description="Display branding in the widget footer."
      >
        <Switch
          checked={value.showBranding}
          onCheckedChange={(checked) => onChange({ showBranding: checked })}
        />
      </ToggleRow>
    </div>
  );
}
