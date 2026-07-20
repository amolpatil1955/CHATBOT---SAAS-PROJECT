'use client';

import { Button, Skeleton, cn } from '@chatbot-pro/ui';
import { Check, FileText, Globe, PencilLine, Plus, ShoppingBag } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { formatNumber } from '@/lib/format';

type SourceKind = 'website' | 'file' | 'shopify' | 'manual';
interface KnowledgeSource {
  id: string;
  kind: SourceKind;
  name: string;
  detail: string;
  status: 'indexed' | 'processing' | 'failed' | 'empty';
  documents: number;
  lastIndexedAt: string | null;
}

const KIND_ICON: Record<SourceKind, typeof Globe> = {
  website: Globe,
  file: FileText,
  shopify: ShoppingBag,
  manual: PencilLine,
};

function ago(iso: string | null): string {
  if (!iso) return 'not indexed';
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))}m ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86_400)}d ago`;
}

export function KnowledgeSelector({
  selected,
  onChange,
}: {
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  const [sources, setSources] = useState<KnowledgeSource[] | null>(null);

  useEffect(() => {
    void fetch('/api/knowledge-base/sources', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { sources: KnowledgeSource[] }) => setSources(d.sources))
      .catch(() => setSources([]));
  }, []);

  if (!sources) {
    return (
      <div className="flex flex-col gap-2">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    );
  }

  const selectedSet = new Set(selected);
  const toggle = (id: string): void =>
    onChange(selectedSet.has(id) ? selected.filter((s) => s !== id) : [...selected, id]);
  const allSelected = sources.length > 0 && selected.length >= sources.length;

  if (sources.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed p-8 text-center">
        <p className="text-muted-foreground text-sm">
          No knowledge sources yet. Crawl your site or upload docs so this agent can answer from
          them.
        </p>
        <Button variant="outline" size="sm" asChild>
          <Link href="/knowledge-base">
            <Plus /> Add knowledge source
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground text-xs">
          {selected.length === 0
            ? `Using all ${sources.length} sources`
            : `${selected.length} of ${sources.length} sources selected`}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={allSelected ? () => onChange([]) : () => onChange(sources.map((s) => s.id))}
        >
          {allSelected ? 'Use all' : 'Select all'}
        </Button>
      </div>

      <ul className="flex flex-col gap-2">
        {sources.map((source) => {
          const isSelected = selectedSet.has(source.id);
          const Icon = KIND_ICON[source.kind] ?? Globe;
          return (
            <li key={source.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={isSelected}
                onClick={() => toggle(source.id)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-lg border p-3 text-left outline-none transition-colors',
                  'focus-visible:ring-ring/50 focus-visible:ring-2',
                  isSelected
                    ? 'border-primary bg-primary/4'
                    : 'border-border/70 hover:border-border hover:bg-accent/40',
                )}
              >
                <span className="bg-muted text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-lg">
                  <Icon className="size-4" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium">{source.name}</span>
                  <span className="text-muted-foreground text-xs">
                    {formatNumber(source.documents)} document{source.documents === 1 ? '' : 's'} ·{' '}
                    {ago(source.lastIndexedAt)}
                  </span>
                </span>
                <span
                  className={cn(
                    'flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors',
                    isSelected
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border',
                  )}
                >
                  {isSelected && <Check className="size-3.5" strokeWidth={3} />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <p className="text-muted-foreground text-xs">
        Leave everything unselected to let this agent search your entire knowledge base.
      </p>

      <Button variant="outline" size="sm" className="w-fit" asChild>
        <Link href="/knowledge-base">
          <Plus /> Add knowledge source
        </Link>
      </Button>
    </div>
  );
}
