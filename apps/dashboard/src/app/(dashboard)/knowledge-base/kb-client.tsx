'use client';

import { Button, Card, Skeleton } from '@chatbot-pro/ui';
import { FileText, Globe, RefreshCw, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

import type { KnowledgeSourceView } from '@/components/knowledge-base/kb-types';

import { PdfIngestDialog } from '@/components/knowledge-base/pdf-ingest';
import { SourceCard } from '@/components/knowledge-base/source-card';
import { SourceDrawer } from '@/components/knowledge-base/source-drawer';
import { WebsiteIngestDialog } from '@/components/knowledge-base/website-ingest';
import { formatCompact } from '@/lib/format';

export function KnowledgeBaseClient() {
  const [sources, setSources] = useState<KnowledgeSourceView[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [detail, setDetail] = useState<KnowledgeSourceView | null>(null);
  const [websiteOpen, setWebsiteOpen] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/knowledge-base/sources', { cache: 'no-store' });
      if (res.ok) setSources(((await res.json()) as { sources: KnowledgeSourceView[] }).sources);
      else setSources([]);
    } catch {
      setSources([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Keep the grid fresh while any source is still indexing in the background.
  useEffect(() => {
    const active = (sources ?? []).some((s) => s.status === 'processing');
    if (active && !pollRef.current) {
      pollRef.current = setInterval(() => void load(), 3000);
    } else if (!active && pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    return () => {
      if (pollRef.current && !active) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [sources, load]);

  const reindex = useCallback(
    async (s: KnowledgeSourceView) => {
      setBusy(s.id);
      try {
        if (s.kind === 'website') {
          await fetch(`/api/knowledge-base/website/${encodeURIComponent(s.id.slice(4))}`, {
            method: 'POST',
          }).catch(() => {});
        } else {
          await fetch(`/api/knowledge-base/sources/${encodeURIComponent(s.id)}`, {
            method: 'POST',
          }).catch(() => {});
        }
        setTimeout(() => void load(), 1500);
      } finally {
        setBusy(null);
      }
    },
    [load],
  );

  const remove = useCallback(
    async (s: KnowledgeSourceView) => {
      setBusy(s.id);
      setSources((prev) => prev?.filter((x) => x.id !== s.id) ?? null);
      await fetch(`/api/knowledge-base/sources/${encodeURIComponent(s.id)}`, {
        method: 'DELETE',
      }).catch(() => {});
      await load();
      setBusy(null);
    },
    [load],
  );

  const totals = (sources ?? []).reduce(
    (t, s) => ({
      documents: t.documents + s.documents,
      chunks: t.chunks + s.chunks,
      embeddings: t.embeddings + s.embeddings,
      tokens: t.tokens + s.tokens,
    }),
    { documents: 0, chunks: 0, embeddings: 0, tokens: 0 },
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Train your chatbot — the only two methods */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <ActionCard
          icon={Globe}
          title="Fetch data from your website"
          description="Read your pages with Firecrawl and train your chatbot on them."
          cta="Fetch Website"
          onClick={() => setWebsiteOpen(true)}
        />
        <ActionCard
          icon={FileText}
          title="Upload a PDF"
          description="Extract text from a PDF and add it to your knowledge base."
          cta="Upload PDF"
          onClick={() => setPdfOpen(true)}
        />
      </div>

      {/* What the AI has learned */}
      <Card className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-4">
        <Stat label="Documents" value={totals.documents} icon={FileText} />
        <Stat label="Chunks" value={totals.chunks} icon={Sparkles} />
        <Stat label="Embeddings" value={totals.embeddings} icon={Sparkles} />
        <Stat label="Tokens" value={totals.tokens} icon={Sparkles} compact />
      </Card>

      {/* Sources */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold">Knowledge sources</span>
          <Button variant="ghost" size="sm" onClick={() => void load()}>
            <RefreshCw className="size-4" /> Refresh
          </Button>
        </div>

        {sources === null ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-40 w-full rounded-xl" />
            ))}
          </div>
        ) : sources.length === 0 ? (
          <Card className="text-muted-foreground flex flex-col items-center gap-2 p-12 text-center text-sm">
            <Sparkles className="size-6" />
            No knowledge yet. Fetch a website or upload a PDF to train your AI.
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {sources.map((s) => (
              <SourceCard
                key={s.id}
                source={s}
                busy={busy === s.id}
                onView={() => setDetail(s)}
                onReindex={() => void reindex(s)}
                onDelete={() => void remove(s)}
              />
            ))}
          </div>
        )}
      </div>

      <WebsiteIngestDialog
        open={websiteOpen}
        onOpenChange={setWebsiteOpen}
        onIndexed={() => void load()}
      />
      <PdfIngestDialog open={pdfOpen} onOpenChange={setPdfOpen} onIndexed={() => void load()} />
      <SourceDrawer source={detail} onClose={() => setDetail(null)} />
    </div>
  );
}

function ActionCard({
  icon: Icon,
  title,
  description,
  cta,
  onClick,
}: {
  icon: typeof Globe;
  title: string;
  description: string;
  cta: string;
  onClick: () => void;
}) {
  return (
    <Card className="hover:border-primary/40 flex flex-col gap-3 p-5 transition-colors">
      <div className="bg-primary/10 text-primary flex size-11 items-center justify-center rounded-xl">
        <Icon className="size-5" />
      </div>
      <div className="flex flex-1 flex-col gap-1">
        <span className="text-sm font-semibold">{title}</span>
        <span className="text-muted-foreground text-xs">{description}</span>
      </div>
      <Button onClick={onClick} className="w-full">
        <Icon className="size-4" /> {cta}
      </Button>
    </Card>
  );
}

function Stat({
  label,
  value,
  icon: Icon,
  compact,
}: {
  label: string;
  value: number;
  icon: typeof Globe;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="text-muted-foreground flex items-center gap-1.5 text-xs">
        <Icon className="size-3.5" />
        {label}
      </div>
      <span className="text-2xl font-semibold tabular-nums">
        {compact ? formatCompact(value) : value.toLocaleString()}
      </span>
    </div>
  );
}
