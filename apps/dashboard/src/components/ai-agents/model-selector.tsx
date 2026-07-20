'use client';

import { Badge, Skeleton, cn } from '@chatbot-pro/ui';
import { Check, Gauge, Sparkles, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';

interface ChatModel {
  id: string;
  label: string;
  provider: string;
  contextWindow: number;
  description: string;
  available: boolean;
}

const PROVIDER_ICON: Record<string, typeof Zap> = {
  groq: Zap,
  anthropic: Sparkles,
  openai: Gauge,
  grounded: Gauge,
};

export function ModelSelector({
  value,
  onChange,
}: {
  value: string;
  onChange: (modelId: string) => void;
}) {
  const [models, setModels] = useState<ChatModel[] | null>(null);

  useEffect(() => {
    void fetch('/api/chat/models', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { models: ChatModel[] }) => setModels(d.models))
      .catch(() => setModels([]));
  }, []);

  if (!models) {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-32 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Model"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3"
    >
      {models.map((model) => (
        <ModelCard
          key={model.id}
          model={model}
          selected={model.id === value}
          onSelect={() => onChange(model.id)}
        />
      ))}
    </div>
  );
}

function ModelCard({
  model,
  selected,
  onSelect,
}: {
  model: ChatModel;
  selected: boolean;
  onSelect: () => void;
}) {
  const Icon = PROVIDER_ICON[model.provider] ?? Zap;
  const disabled = !model.available;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        'group relative flex flex-col gap-2.5 rounded-xl border p-4 text-left outline-none transition-colors',
        'focus-visible:ring-ring/50 focus-visible:ring-2',
        disabled && 'cursor-not-allowed opacity-55',
        selected
          ? 'border-primary bg-primary/4 ring-primary/20 ring-1'
          : 'hover:border-border hover:bg-accent/40 border-border/70',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            'flex size-8 items-center justify-center rounded-lg',
            selected ? 'bg-primary/12 text-primary' : 'bg-muted text-muted-foreground',
          )}
        >
          <Icon className="size-4" />
        </span>
        <span
          className={cn(
            'flex size-5 items-center justify-center rounded-full border transition-colors',
            selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
          )}
        >
          {selected && <Check className="size-3" strokeWidth={3} />}
        </span>
      </div>

      <div className="flex flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">{model.label}</span>
          {disabled ? (
            <Badge variant="warning" className="px-1.5 py-0 text-[10px]">
              needs key
            </Badge>
          ) : null}
        </div>
        <span className="text-muted-foreground text-xs capitalize">{model.provider}</span>
      </div>

      <p className="text-muted-foreground text-xs leading-relaxed">{model.description}</p>

      <div className="mt-auto pt-1">
        <span className="text-muted-foreground text-[11px]">
          {Math.round(model.contextWindow / 1000)}K context
        </span>
      </div>
    </button>
  );
}
