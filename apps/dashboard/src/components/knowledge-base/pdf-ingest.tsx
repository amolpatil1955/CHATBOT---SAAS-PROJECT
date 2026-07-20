'use client';

import {
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Progress,
  ScrollArea,
} from '@chatbot-pro/ui';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  FileText,
  Hash,
  Layers,
  Loader2,
  Sparkles,
  Type,
  Upload,
  User,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { formatBytes, formatCompact } from '@/lib/format';

interface PdfResult {
  fileId: string;
  documentId: string | null;
  duplicate: boolean;
  imageOnly: boolean;
  pageCount: number;
  filename: string;
  sizeBytes: number;
  title: string | null;
  author: string | null;
  wordCount: number;
  preview: string;
  sections: string[];
}

type Phase = 'idle' | 'uploading' | 'chunking' | 'embedding' | 'ready' | 'error' | 'skipped';

const STEPS: { keys: Phase[]; label: string; icon: typeof Upload }[] = [
  { keys: ['uploading'], label: 'Uploading & extracting text', icon: Upload },
  { keys: ['chunking'], label: 'Generating chunks', icon: Layers },
  { keys: ['embedding'], label: 'Generating embeddings', icon: Sparkles },
  { keys: ['ready'], label: 'Saved to Knowledge Base', icon: CheckCircle2 },
];

const PHASE_PROGRESS: Record<Phase, number> = {
  idle: 0,
  uploading: 20,
  chunking: 50,
  embedding: 80,
  ready: 100,
  error: 100,
  skipped: 100,
};

export function PdfIngestDialog({
  open,
  onOpenChange,
  onIndexed,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onIndexed: () => void;
}) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [result, setResult] = useState<PdfResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [chunks, setChunks] = useState(0);
  const [vectors, setVectors] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopPoll = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const pollStatus = useCallback(
    async (fileId: string) => {
      try {
        const res = await fetch('/api/knowledge-base/uploads', { cache: 'no-store' });
        const data = (await res.json()) as {
          files?: {
            id: string;
            documentStatus: string | null;
            chunkCount: number;
            vectorCount: number;
          }[];
        };
        const row = data.files?.find((f) => f.id === fileId);
        if (!row) return;
        setChunks(row.chunkCount);
        setVectors(row.vectorCount);
        const s = row.documentStatus;
        if (s === 'INDEXED') {
          setPhase('ready');
          stopPoll();
          onIndexed();
        } else if (s === 'FAILED') {
          setPhase('error');
          setError('Indexing failed for this document.');
          stopPoll();
        } else if (s === 'EMBEDDING') {
          setPhase('embedding');
        } else {
          setPhase('chunking');
        }
      } catch {
        /* transient */
      }
    },
    [onIndexed, stopPoll],
  );

  const handleFile = useCallback(
    async (file: File) => {
      setError(null);
      setNotice(null);
      setResult(null);
      setChunks(0);
      setVectors(0);
      setPhase('uploading');
      stopPoll();
      try {
        const form = new FormData();
        form.append('file', file);
        const res = await fetch('/api/knowledge-base/upload', { method: 'POST', body: form });
        const data = (await res.json()) as PdfResult & { error?: string };
        if (!res.ok) {
          setError(data.error ?? 'Upload failed.');
          setPhase('error');
          return;
        }
        setResult(data);
        if (data.imageOnly) {
          setNotice('This PDF has no text layer (scanned). Stored and flagged for OCR.');
          setPhase('skipped');
          onIndexed();
          return;
        }
        if (data.duplicate) {
          setNotice('This PDF is already in your knowledge base.');
          setPhase('ready');
          onIndexed();
          return;
        }
        setPhase('chunking');
        void pollStatus(data.fileId);
        pollRef.current = setInterval(() => void pollStatus(data.fileId), 1200);
      } catch {
        setError('Network error — please try again.');
        setPhase('error');
      }
    },
    [onIndexed, pollStatus, stopPoll],
  );

  const reset = useCallback(() => {
    stopPoll();
    setPhase('idle');
    setResult(null);
    setError(null);
    setNotice(null);
    setChunks(0);
    setVectors(0);
  }, [stopPoll]);

  const close = () => {
    onOpenChange(false);
    setTimeout(reset, 200);
  };

  useEffect(() => () => stopPoll(), [stopPoll]);

  const busy = phase === 'idle';

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      <DialogContent className="top-[8%] max-w-2xl p-0">
        {phase === 'idle' ? (
          <div className="flex flex-col gap-5 p-6">
            <div className="flex items-center gap-3">
              <div className="bg-primary/10 text-primary flex size-11 items-center justify-center rounded-xl">
                <FileText className="size-5" />
              </div>
              <div>
                <DialogTitle>Upload a PDF</DialogTitle>
                <DialogDescription>
                  We extract the text, show you what was learned, then chunk + embed it.
                </DialogDescription>
              </div>
            </div>

            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void handleFile(f);
              }}
              className={`flex flex-col items-center gap-2 rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors ${
                dragging ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'
              }`}
            >
              <Upload className="text-muted-foreground size-7" />
              <span className="text-sm font-medium">Drop a PDF here or click to browse</span>
              <span className="text-muted-foreground text-xs">PDF · up to 25 MB</span>
            </button>
            <input
              ref={inputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFile(f);
                e.target.value = '';
              }}
            />
          </div>
        ) : (
          <div className="flex max-h-[80vh] flex-col">
            <div className="flex items-center justify-between border-b p-4">
              <DialogTitle className="truncate">
                {phase === 'ready'
                  ? 'PDF added to Knowledge Base'
                  : phase === 'error'
                    ? 'Upload failed'
                    : phase === 'skipped'
                      ? 'Stored — pending OCR'
                      : 'Processing PDF…'}
              </DialogTitle>
              <span className="text-muted-foreground text-xs tabular-nums">
                {PHASE_PROGRESS[phase]}%
              </span>
            </div>
            <Progress value={PHASE_PROGRESS[phase]} className="h-1 rounded-none" />

            <ScrollArea className="max-h-[65vh]">
              <div className="flex flex-col gap-4 p-5">
                {/* Steps */}
                {phase !== 'skipped' ? (
                  <div className="flex flex-col gap-1">
                    {STEPS.map((step) => {
                      const order: Phase[] = ['uploading', 'chunking', 'embedding', 'ready'];
                      const stepIdx = order.indexOf(step.keys[0]!);
                      const curIdx = order.indexOf(phase === 'error' ? 'uploading' : phase);
                      const state =
                        phase === 'error' && step.keys[0] === 'uploading'
                          ? 'error'
                          : phase === 'ready' || stepIdx < curIdx
                            ? 'done'
                            : stepIdx === curIdx
                              ? 'active'
                              : 'pending';
                      const Icon = step.icon;
                      return (
                        <div key={step.label} className="flex items-center gap-3 py-1">
                          <div
                            className={`flex size-6 shrink-0 items-center justify-center rounded-full border ${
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
                              <Check className="size-3" />
                            ) : state === 'active' ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : state === 'error' ? (
                              <AlertTriangle className="size-3" />
                            ) : (
                              <Icon className="size-3" />
                            )}
                          </div>
                          <span
                            className={`text-sm ${state === 'pending' ? 'text-muted-foreground' : 'font-medium'}`}
                          >
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                {notice ? (
                  <div className="border-primary/30 bg-primary/5 text-foreground/80 rounded-lg border px-3 py-2 text-sm">
                    {notice}
                  </div>
                ) : null}
                {error ? (
                  <div className="border-destructive/30 bg-destructive/10 text-destructive flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
                    <AlertTriangle className="size-4 shrink-0" />
                    {error}
                  </div>
                ) : null}

                {/* What was learned */}
                {result ? (
                  <div className="flex flex-col gap-3">
                    <span className="text-muted-foreground text-xs font-medium">
                      What the AI learned
                    </span>
                    <div className="bg-muted/40 flex flex-col gap-2 rounded-xl border p-3">
                      <div className="flex items-start gap-3">
                        <div className="bg-background flex size-10 shrink-0 items-center justify-center rounded-lg border">
                          <FileText className="text-muted-foreground size-5" />
                        </div>
                        <div className="flex min-w-0 flex-col">
                          <span className="truncate text-sm font-semibold">
                            {result.title ?? result.filename}
                          </span>
                          <span className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-xs">
                            {result.author ? (
                              <span className="inline-flex items-center gap-1">
                                <User className="size-3" />
                                {result.author}
                              </span>
                            ) : null}
                            <span>{formatBytes(result.sizeBytes)}</span>
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-4 gap-2">
                        <MiniStat icon={FileText} label="Pages" value={String(result.pageCount)} />
                        <MiniStat
                          icon={Type}
                          label="Words"
                          value={formatCompact(result.wordCount)}
                        />
                        <MiniStat icon={Layers} label="Chunks" value={formatCompact(chunks)} />
                        <MiniStat
                          icon={Sparkles}
                          label="Embeddings"
                          value={formatCompact(vectors)}
                        />
                      </div>
                    </div>

                    {result.sections.length > 0 ? (
                      <div className="flex flex-col gap-1.5">
                        <span className="text-muted-foreground text-xs font-medium">
                          Sections detected
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {result.sections.map((s) => (
                            <Badge key={s} variant="secondary" className="font-normal">
                              {s}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {result.preview ? (
                      <div className="flex flex-col gap-1.5">
                        <span className="text-muted-foreground flex items-center gap-1 text-xs font-medium">
                          <Hash className="size-3" /> Extracted preview
                        </span>
                        <p className="bg-muted/40 text-foreground/80 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-lg border p-3 text-xs">
                          {result.preview}
                          {result.wordCount > 120 ? '…' : ''}
                        </p>
                      </div>
                    ) : null}
                  </div>
                ) : busy ? (
                  <div className="text-muted-foreground flex items-center gap-2 text-sm">
                    <Loader2 className="size-4 animate-spin" /> Extracting text…
                  </div>
                ) : null}
              </div>
            </ScrollArea>

            <div className="flex items-center justify-end gap-2 border-t p-3">
              {phase === 'ready' || phase === 'error' || phase === 'skipped' ? (
                <>
                  <Button variant="ghost" onClick={reset}>
                    Add another
                  </Button>
                  <Button onClick={close}>Done</Button>
                </>
              ) : (
                <Button variant="ghost" onClick={close}>
                  Run in background
                </Button>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function MiniStat({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof FileText;
  label: string;
  value: string;
}) {
  return (
    <div className="bg-background flex flex-col gap-0.5 rounded-lg border p-2">
      <div className="text-muted-foreground flex items-center gap-1 text-[10px]">
        <Icon className="size-2.5" />
        {label}
      </div>
      <span className="text-sm font-semibold tabular-nums">{value}</span>
    </div>
  );
}
