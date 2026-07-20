'use client';

import { Badge, Button, Card, type BadgeProps } from '@chatbot-pro/ui';
import { Download, FileText, Globe, Loader2, RefreshCw, ShoppingBag, Trash2 } from 'lucide-react';

import type { KnowledgeSourceView, SourceKind, SourceStatus } from './kb-types';

import { formatBytes, formatCompact } from '@/lib/format';

const KIND_ICON: Record<SourceKind, typeof Globe> = {
  website: Globe,
  file: FileText,
  shopify: ShoppingBag,
  manual: FileText,
};

const STATUS_META: Record<SourceStatus, { label: string; variant: BadgeProps['variant'] }> = {
  indexed: { label: 'Indexed', variant: 'success' },
  processing: { label: 'Processing', variant: 'secondary' },
  failed: { label: 'Failed', variant: 'destructive' },
  empty: { label: 'No content', variant: 'warning' },
};

function relTime(iso: string | null): string {
  if (!iso) return 'never';
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function SourceCard({
  source,
  busy,
  onView,
  onReindex,
  onDelete,
}: {
  source: KnowledgeSourceView;
  busy: boolean;
  onView: () => void;
  onReindex: () => void;
  onDelete: () => void;
}) {
  const Icon = KIND_ICON[source.kind];
  const meta = STATUS_META[source.status];

  return (
    <Card className="hover:border-primary/40 group flex flex-col gap-3 p-4 transition-colors">
      <div className="flex items-start gap-3">
        <div className="bg-muted flex size-10 shrink-0 items-center justify-center rounded-lg">
          {source.status === 'processing' ? (
            <Loader2 className="text-primary size-4 animate-spin" />
          ) : (
            <Icon className="size-4" />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-semibold">{source.name}</span>
          <span className="text-muted-foreground truncate text-xs">{source.detail}</span>
        </div>
        <Badge variant={meta.variant} className="shrink-0">
          {meta.label}
        </Badge>
      </div>

      <div className="grid grid-cols-4 gap-2 border-y py-2.5">
        <Metric label={source.kind === 'website' ? 'Pages' : 'Docs'} value={source.documents} />
        <Metric label="Chunks" value={source.chunks} />
        <Metric label="Vectors" value={source.embeddings} />
        <Metric label="Tokens" value={source.tokens} compact />
      </div>

      <div className="flex items-center justify-between">
        <span className="text-muted-foreground text-xs">
          {source.sizeBytes ? `${formatBytes(source.sizeBytes)} · ` : ''}indexed{' '}
          {relTime(source.lastIndexedAt)}
        </span>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" onClick={onView}>
            View
          </Button>
          <Button variant="ghost" size="icon" title="Re-index" disabled={busy} onClick={onReindex}>
            <RefreshCw className={`size-4 ${busy ? 'animate-spin' : ''}`} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            title="Download extracted text"
            onClick={() =>
              window.open(
                `/api/knowledge-base/sources/${encodeURIComponent(source.id)}/text`,
                '_blank',
              )
            }
          >
            <Download className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" title="Delete" disabled={busy} onClick={onDelete}>
            <Trash2 className="size-4" />
          </Button>
        </div>
      </div>
    </Card>
  );
}

function Metric({ label, value, compact }: { label: string; value: number; compact?: boolean }) {
  return (
    <div className="flex flex-col">
      <span className="text-sm font-semibold tabular-nums">
        {compact ? formatCompact(value) : value.toLocaleString()}
      </span>
      <span className="text-muted-foreground text-[11px]">{label}</span>
    </div>
  );
}
