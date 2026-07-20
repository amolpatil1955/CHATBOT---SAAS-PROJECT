'use client';

import { cn, Textarea } from '@chatbot-pro/ui';
import { Sparkles } from 'lucide-react';

const TEMPLATES: { label: string; prompt: string }[] = [
  {
    label: 'Customer support',
    prompt:
      'You are a friendly customer support assistant. Answer questions accurately using only the connected knowledge base. Keep replies concise and on-brand. If you are unsure, say so and offer to connect the customer with a human.',
  },
  {
    label: 'Sales concierge',
    prompt:
      'You are a sales concierge. Help visitors find the right product for their needs, ask thoughtful qualifying questions, and capture their name and email when they show strong interest so a teammate can follow up.',
  },
  {
    label: 'Technical assistant',
    prompt:
      'You are a technical assistant. Give precise, step-by-step answers grounded in the documentation. Include short code or configuration examples where helpful, and link to the relevant source when possible.',
  },
];

export function PromptEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-muted-foreground mr-1 flex items-center gap-1 text-xs">
          <Sparkles className="size-3.5" /> Start from
        </span>
        {TEMPLATES.map((template) => (
          <button
            key={template.label}
            type="button"
            onClick={() => onChange(template.prompt)}
            className="border-border/70 text-muted-foreground hover:text-foreground hover:bg-accent rounded-md border px-2.5 py-1 text-xs font-medium transition-colors"
          >
            {template.label}
          </button>
        ))}
      </div>

      <Textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={9}
        placeholder="Describe how the agent should behave, its tone, and any rules it must follow…"
        className="resize-y font-mono text-[13px] leading-relaxed"
      />

      <div className="flex items-center justify-between">
        <p className="text-muted-foreground text-xs">
          Instructions are prepended to every conversation.
        </p>
        <span
          className={cn(
            'text-xs tabular-nums',
            value.length > 4000 ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground',
          )}
        >
          {value.length.toLocaleString('en-US')} characters
        </span>
      </div>
    </div>
  );
}
