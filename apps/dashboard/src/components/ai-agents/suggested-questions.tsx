'use client';

import { Button, Input } from '@chatbot-pro/ui';
import { GripVertical, Plus, X } from 'lucide-react';

const MAX_QUESTIONS = 6;

export function SuggestedQuestionsEditor({
  value,
  onChange,
}: {
  value: string[];
  onChange: (next: string[]) => void;
}) {
  function update(index: number, text: string) {
    onChange(value.map((question, i) => (i === index ? text : question)));
  }

  function remove(index: number) {
    onChange(value.filter((_, i) => i !== index));
  }

  function add() {
    if (value.length >= MAX_QUESTIONS) return;
    onChange([...value, '']);
  }

  return (
    <div className="flex flex-col gap-2">
      {value.length === 0 && (
        <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-4 text-center text-xs">
          No suggested questions yet. Add a few to help visitors get started.
        </p>
      )}

      {value.map((question, index) => (
        <div key={index} className="flex items-center gap-2">
          <GripVertical className="text-muted-foreground/50 size-4 shrink-0" aria-hidden />
          <Input
            value={question}
            onChange={(event) => update(index, event.target.value)}
            placeholder={`Question ${index + 1}`}
            aria-label={`Suggested question ${index + 1}`}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground hover:text-destructive size-9 shrink-0"
            onClick={() => remove(index)}
            aria-label={`Remove question ${index + 1}`}
          >
            <X className="size-4" />
          </Button>
        </div>
      ))}

      <div className="flex items-center justify-between pl-6">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={add}
          disabled={value.length >= MAX_QUESTIONS}
        >
          <Plus /> Add question
        </Button>
        <span className="text-muted-foreground text-xs tabular-nums">
          {value.length}/{MAX_QUESTIONS}
        </span>
      </div>
    </div>
  );
}
