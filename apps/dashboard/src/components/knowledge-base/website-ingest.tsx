'use client';

import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Input,
  Progress,
  ScrollArea,
} from '@chatbot-pro/ui';
import {
  AlertTriangle,
  Boxes,
  Check,
  CheckCircle2,
  Database,
  FileText,
  Globe,
  Hash,
  Layers,
  Link2,
  Loader2,
  Search,
  Sparkles,
  Type,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { useWebsiteIngest, type WebsitePhase, type WebsiteStatus } from './use-website';

import { formatBytes, formatCompact } from '@/lib/format';

const STEPS: { key: WebsitePhase; label: string; icon: typeof Globe }[] = [
  { key: 'connecting', label: 'Connecting to website', icon: Link2 },
  { key: 'discovering', label: 'Finding pages', icon: Search },
  { key: 'reading', label: 'Reading content', icon: FileText },
  { key: 'extracting', label: 'Extracting text', icon: Type },
  { key: 'chunking', label: 'Generating chunks', icon: Layers },
  { key: 'embedding', label: 'Generating embeddings', icon: Sparkles },
  { key: 'saving', label: 'Saving to Knowledge Base', icon: Database },
  { key: 'completed', label: 'Completed', icon: CheckCircle2 },
];

const PHASE_INDEX: Record<WebsitePhase, number> = {
  queued: 0,
  connecting: 0,
  discovering: 1,
  reading: 2,
  extracting: 3,
  chunking: 4,
  embedding: 5,
  saving: 6,
  completed: 7,
  error: -1,
};

function overallProgress(status: WebsiteStatus): number {
  if (status.status === 'READY') return 100;
  if (status.status === 'FAILED') return 100;
  const idx = Math.max(0, PHASE_INDEX[status.phase]);
  return Math.min(96, Math.round((idx / STEPS.length) * 100) + 4);
}

export function WebsiteIngestDialog({
  open,
  onOpenChange,
  onIndexed,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onIndexed: () => void;
}) {
  const { status, error, starting, start, reset } = useWebsiteIngest(onIndexed);
  const [url, setUrl] = useState('');
  const [maxPages, setMaxPages] = useState(25);

  const running = status !== null;

  const close = () => {
    onOpenChange(false);
    // Let the fade-out finish before clearing the panel.
    setTimeout(reset, 200);
  };

  const submit = () => {
    if (!url.trim() || starting) return;
    void start(url.trim(), maxPages);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      <DialogContent className="top-[8%] max-w-3xl p-0">
        {!running ? (
          <IntakeForm
            url={url}
            setUrl={setUrl}
            maxPages={maxPages}
            setMaxPages={setMaxPages}
            starting={starting}
            error={error}
            onSubmit={submit}
          />
        ) : (
          <LiveExperience status={status} onClose={close} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function IntakeForm({
  url,
  setUrl,
  maxPages,
  setMaxPages,
  starting,
  error,
  onSubmit,
}: {
  url: string;
  setUrl: (v: string) => void;
  maxPages: number;
  setMaxPages: (v: number) => void;
  starting: boolean;
  error: string | null;
  onSubmit: () => void;
}) {
  return (
    <div className="flex flex-col gap-5 p-6">
      <div className="flex items-center gap-3">
        <div className="bg-primary/10 text-primary flex size-11 items-center justify-center rounded-xl">
          <Globe className="size-5" />
        </div>
        <div>
          <DialogTitle>Fetch data from your website</DialogTitle>
          <DialogDescription>
            We read your pages, extract the text, and train your chatbot on it — automatically.
          </DialogDescription>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Input
          type="url"
          autoFocus
          placeholder="https://your-website.com"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && onSubmit()}
        />
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground text-xs">Pages to fetch:</span>
          {[10, 25, 50].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setMaxPages(n)}
              className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                maxPages === n
                  ? 'border-primary bg-primary/10 text-primary font-medium'
                  : 'text-muted-foreground hover:bg-accent'
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <div className="border-destructive/30 bg-destructive/10 text-destructive flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
          <AlertTriangle className="size-4 shrink-0" />
          {error}
        </div>
      ) : null}

      <Button onClick={onSubmit} disabled={!url.trim() || starting} className="w-full">
        {starting ? <Loader2 className="animate-spin" /> : <Globe />}
        Fetch Website
      </Button>
    </div>
  );
}

function LiveExperience({ status, onClose }: { status: WebsiteStatus; onClose: () => void }) {
  const currentIdx = PHASE_INDEX[status.phase];
  const isError = status.status === 'FAILED';
  const isDone = status.status === 'READY';
  const words = useMemo(() => status.pages.reduce((s, p) => s + p.wordCount, 0), [status.pages]);

  return (
    <div className="flex max-h-[80vh] flex-col">
      <div className="flex items-center justify-between border-b p-4">
        <div className="flex min-w-0 items-center gap-2">
          <DialogTitle className="truncate">
            {isDone
              ? 'Website added to Knowledge Base'
              : isError
                ? 'Fetch failed'
                : 'Training your chatbot…'}
          </DialogTitle>
          {status.engine === 'fixture' ? (
            <Badge variant="warning" className="shrink-0 text-[10px]">
              Demo mode
            </Badge>
          ) : null}
        </div>
        <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
          {overallProgress(status)}%
        </span>
      </div>
      <Progress value={overallProgress(status)} className="h-1 rounded-none" />

      <div className="grid flex-1 grid-cols-1 overflow-hidden md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        {/* Steps */}
        <div className="flex flex-col gap-1 border-b p-5 md:border-b-0 md:border-r">
          {STEPS.map((step, i) => {
            const state =
              isError && i === Math.max(0, currentIdx)
                ? 'error'
                : isDone || i < currentIdx
                  ? 'done'
                  : i === currentIdx
                    ? 'active'
                    : 'pending';
            const Icon = step.icon;
            return (
              <div key={step.key} className="flex items-center gap-3 py-1.5">
                <div
                  className={`flex size-7 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    state === 'done'
                      ? 'border-primary bg-primary text-primary-foreground'
                      : state === 'active'
                        ? 'border-primary text-primary'
                        : state === 'error'
                          ? 'border-destructive text-destructive'
                          : 'border-border text-muted-foreground'
                  }`}
                >
                  {state === 'done' ? (
                    <Check className="size-3.5" />
                  ) : state === 'active' ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : state === 'error' ? (
                    <AlertTriangle className="size-3.5" />
                  ) : (
                    <Icon className="size-3.5" />
                  )}
                </div>
                <span
                  className={`text-sm ${
                    state === 'pending' ? 'text-muted-foreground' : 'text-foreground font-medium'
                  }`}
                >
                  {step.label}
                </span>
                {step.key === 'reading' && state === 'active' && status.currentUrl ? (
                  <span className="text-muted-foreground ml-auto max-w-[45%] truncate text-[11px]">
                    {pathOf(status.currentUrl)}
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>

        {/* Live preview */}
        <ScrollArea className="max-h-[60vh]">
          <div className="flex flex-col gap-4 p-5">
            <SitePreview status={status} />
            <div className="grid grid-cols-3 gap-2">
              <StatTile
                icon={FileText}
                label="Pages"
                value={formatCompact(status.pagesDiscovered)}
              />
              <StatTile icon={Type} label="Words" value={formatCompact(words)} />
              <StatTile icon={Layers} label="Chunks" value={formatCompact(status.chunkCount)} />
              <StatTile
                icon={Sparkles}
                label="Embeddings"
                value={formatCompact(status.vectorCount)}
              />
              <StatTile icon={Hash} label="Tokens" value={formatCompact(status.tokenCount)} />
              <StatTile icon={Boxes} label="Size" value={formatBytes(status.sizeBytes)} />
            </div>

            {status.pages.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                <span className="text-muted-foreground text-xs font-medium">
                  Discovered pages ({status.pages.length})
                </span>
                <div className="flex flex-col gap-1">
                  {status.pages.map((p) => (
                    <div
                      key={p.url}
                      className="animate-in fade-in slide-in-from-bottom-1 flex items-center gap-2 rounded-md border px-2.5 py-1.5"
                    >
                      <Check className="text-primary size-3.5 shrink-0" />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-xs font-medium">
                          {p.title ?? pathOf(p.url)}
                        </span>
                        <span className="text-muted-foreground truncate text-[11px]">
                          {pathOf(p.url)}
                        </span>
                      </div>
                      <span className="text-muted-foreground shrink-0 text-[11px] tabular-nums">
                        {formatCompact(p.wordCount)} words
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {isError ? (
              <div className="border-destructive/30 bg-destructive/10 text-destructive flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
                <AlertTriangle className="size-4 shrink-0" />
                {status.error ?? 'Something went wrong while fetching this website.'}
              </div>
            ) : null}
          </div>
        </ScrollArea>
      </div>

      <div className="flex items-center justify-end gap-2 border-t p-3">
        {isDone || isError ? (
          <Button onClick={onClose}>{isDone ? 'Done' : 'Close'}</Button>
        ) : (
          <Button variant="ghost" onClick={onClose}>
            Run in background
          </Button>
        )}
      </div>
    </div>
  );
}

function SitePreview({ status }: { status: WebsiteStatus }) {
  return (
    <div className="bg-muted/40 flex gap-3 rounded-xl border p-3">
      {status.screenshotUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={status.screenshotUrl}
          alt=""
          className="size-14 shrink-0 rounded-lg border object-cover"
          onError={(e) => (e.currentTarget.style.display = 'none')}
        />
      ) : (
        <div className="bg-background flex size-14 shrink-0 items-center justify-center rounded-lg border">
          {status.faviconUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={status.faviconUrl}
              alt=""
              className="size-6"
              onError={(e) => (e.currentTarget.style.display = 'none')}
            />
          ) : (
            <Globe className="text-muted-foreground size-6" />
          )}
        </div>
      )}
      <div className="flex min-w-0 flex-col justify-center">
        <span className="truncate text-sm font-semibold">{status.title ?? hostOf(status.url)}</span>
        <span className="text-muted-foreground truncate text-xs">{hostOf(status.url)}</span>
        {status.description ? (
          <span className="text-muted-foreground mt-0.5 line-clamp-2 text-xs">
            {status.description}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Globe;
  label: string;
  value: string;
}) {
  return (
    <div className="bg-muted/40 flex flex-col gap-1 rounded-lg border p-2.5">
      <div className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
        <Icon className="size-3" />
        {label}
      </div>
      <span className="text-base font-semibold tabular-nums transition-all">{value}</span>
    </div>
  );
}

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function pathOf(url: string): string {
  try {
    const u = new URL(url);
    return u.pathname === '/' ? '/' : u.pathname;
  } catch {
    return url;
  }
}
