'use client';

import { cn } from '@chatbot-pro/ui';
import { MessageSquare, Send, Sparkles } from 'lucide-react';

import type { AgentDraft } from '@/components/ai-agents/agent-draft';

export function AgentPreview({ draft, initials }: { draft: AgentDraft; initials: string }) {
  const accent = draft.widget.accent;
  const name = draft.name.trim() || 'Your agent';
  const greeting = draft.greeting.trim() || 'Hi! How can I help you today?';
  const questions = draft.suggestedQuestions
    .map((q) => q.trim())
    .filter(Boolean)
    .slice(0, 3);
  const alignLeft = draft.widget.position === 'left';

  return (
    <div className="flex flex-col gap-3">
      <div
        className={cn(
          'from-muted/60 h-120 bg-linear-to-br relative overflow-hidden rounded-xl border to-transparent p-4',
        )}
      >
        {/* Chat window */}
        <div
          className={cn(
            'bg-background w-76 absolute bottom-16 flex flex-col overflow-hidden rounded-2xl border shadow-xl',
            alignLeft ? 'left-4' : 'right-4',
          )}
        >
          {/* Header */}
          <div
            className="flex items-center gap-2.5 px-4 py-3 text-white"
            style={{ backgroundColor: accent }}
          >
            <span className="flex size-8 items-center justify-center rounded-full bg-white/20 text-xs font-semibold">
              {initials}
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-semibold">{name}</span>
              <span className="flex items-center gap-1 text-[11px] text-white/80">
                <span className="size-1.5 rounded-full bg-emerald-300" /> Online
              </span>
            </div>
          </div>

          {/* Messages */}
          <div className="flex flex-col gap-2 p-3">
            <div className="bg-muted max-w-[85%] self-start rounded-2xl rounded-bl-sm px-3 py-2 text-xs leading-relaxed">
              {greeting}
            </div>

            {questions.length > 0 && (
              <div className="flex flex-col items-start gap-1.5 pt-1">
                {questions.map((question, index) => (
                  <span
                    key={index}
                    className="rounded-full border bg-transparent px-3 py-1.5 text-xs font-medium"
                    style={{ borderColor: accent, color: accent }}
                  >
                    {question}
                  </span>
                ))}
              </div>
            )}

            <div
              className="mt-1 max-w-[85%] self-end rounded-2xl rounded-br-sm px-3 py-2 text-xs leading-relaxed text-white"
              style={{ backgroundColor: accent }}
            >
              {questions[0] ?? 'Do you have any availability this week?'}
            </div>
          </div>

          {/* Input */}
          <div className="flex items-center gap-2 border-t px-3 py-2.5">
            <span className="text-muted-foreground flex-1 text-xs">Message…</span>
            <span
              className="flex size-6 items-center justify-center rounded-full text-white"
              style={{ backgroundColor: accent }}
            >
              <Send className="size-3" />
            </span>
          </div>

          {draft.widget.showBranding && (
            <div className="text-muted-foreground border-t py-1.5 text-center text-[10px]">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="size-2.5" /> Powered by ChatBot Pro
              </span>
            </div>
          )}
        </div>

        {/* Launcher */}
        <div
          className={cn(
            'absolute bottom-4 flex items-center gap-2',
            alignLeft ? 'left-4 flex-row' : 'right-4 flex-row-reverse',
          )}
        >
          <span
            className="flex size-12 items-center justify-center rounded-full text-white shadow-lg"
            style={{ backgroundColor: accent }}
          >
            <MessageSquare className="size-5" />
          </span>
          {draft.widget.launcherLabel.trim() && (
            <span className="bg-background rounded-full border px-3 py-1.5 text-xs font-medium shadow-sm">
              {draft.widget.launcherLabel}
            </span>
          )}
        </div>
      </div>

      <p className="text-muted-foreground text-center text-xs">
        Live preview · updates as you edit
      </p>
    </div>
  );
}
