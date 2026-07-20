'use client';

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  cn,
  Progress,
  Switch,
} from '@chatbot-pro/ui';
import { AlertCircle, CheckCircle2, Clock, Loader2, RefreshCw, ShoppingBag } from 'lucide-react';
import { useState } from 'react';

import { useShopifySync, type SyncStatus } from './use-shopify-sync';

const RESOURCE_TYPES = [
  { value: 'PRODUCT', label: 'Products' },
  { value: 'COLLECTION', label: 'Collections' },
  { value: 'PAGE', label: 'Pages' },
  { value: 'ARTICLE', label: 'Blog posts' },
  { value: 'POLICY', label: 'Policies' },
] as const;

function timeAgo(iso: string | null): string {
  if (!iso) return '';
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  return hours < 24 ? `${hours}h ago` : `${Math.round(hours / 24)}d ago`;
}

export function ShopifySync() {
  const { status, jobs, running, error, start } = useShopifySync();
  const [selected, setSelected] = useState<string[]>(RESOURCE_TYPES.map((type) => type.value));
  const [incremental, setIncremental] = useState(false);

  function toggle(type: string) {
    setSelected((prev) =>
      prev.includes(type) ? prev.filter((value) => value !== type) : [...prev, type],
    );
  }

  function run() {
    if (running || selected.length === 0) return;
    void start({ types: selected, incremental });
  }

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShoppingBag className="size-4" /> Catalog sync
          </CardTitle>
          <CardDescription>
            Pull products, collections, pages, blog posts, and policies into the knowledge base.
            Synced content is embedded automatically so the assistant can answer from it.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            {RESOURCE_TYPES.map((type) => (
              <button
                key={type.value}
                type="button"
                onClick={() => toggle(type.value)}
                disabled={running}
                className={cn(
                  'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-60',
                  selected.includes(type.value)
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-muted-foreground hover:bg-accent',
                )}
              >
                {type.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm">
              <Switch
                checked={incremental}
                onCheckedChange={setIncremental}
                disabled={running}
                aria-label="Incremental"
              />
              <span className="font-medium">Incremental</span>
              <span className="text-muted-foreground">(only changed since last sync)</span>
            </label>
            <Button onClick={run} disabled={running || selected.length === 0} className="gap-2">
              {running ? <Loader2 className="animate-spin" /> : <RefreshCw className="size-4" />}
              {running ? 'Syncing…' : 'Sync now'}
            </Button>
          </div>
          {error && <p className="text-destructive text-sm">{error}</p>}
        </CardContent>
      </Card>

      {status && <ActiveSync status={status} />}

      <Card className="gap-0 py-0">
        <CardHeader className="p-4">
          <CardTitle className="text-sm">Sync history</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {jobs.length === 0 ? (
            <p className="text-muted-foreground px-4 pb-4 text-sm">No syncs yet.</p>
          ) : (
            <ul className="divide-y">
              {jobs.map((job) => (
                <li
                  key={job.jobId}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <StatusIcon status={job.status} />
                    <span className="text-muted-foreground truncate">
                      {job.resourcesSynced} synced · {job.resourcesCreated} new ·{' '}
                      {job.resourcesUpdated} updated
                      {job.resourcesDeleted > 0 ? ` · ${job.resourcesDeleted} removed` : ''}
                      {job.resourcesFailed > 0 ? ` · ${job.resourcesFailed} failed` : ''}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {job.trigger}
                    </Badge>
                    <span className="text-muted-foreground text-xs">
                      {timeAgo(job.finishedAt ?? job.createdAt)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function ActiveSync({ status }: { status: SyncStatus }) {
  const indexing = status.indexing;
  const syncing = status.status === 'RUNNING';
  return (
    <Card>
      <CardContent className="flex flex-col gap-4 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusIcon status={status.status} />
          <span className="text-sm font-medium capitalize">{status.status.toLowerCase()}</span>
          {status.incremental && <Badge variant="outline">incremental</Badge>}
          {status.currentResource && syncing && (
            <span className="text-muted-foreground truncate text-xs">{status.currentResource}</span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Synced" value={status.resourcesSynced} />
          <Stat label="New" value={status.resourcesCreated} />
          <Stat label="Updated" value={status.resourcesUpdated} />
          <Stat label="Failed" value={status.resourcesFailed} />
        </div>

        {indexing && indexing.documentsTotal > 0 && (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium capitalize">Indexing · {indexing.phase}</span>
              <span className="text-muted-foreground font-mono tabular-nums">
                {indexing.documentsIndexed}/{indexing.documentsTotal} docs · {indexing.vectors}{' '}
                vectors
              </span>
            </div>
            <Progress value={Math.round(indexing.progress * 100)} />
          </div>
        )}

        {status.error && <p className="text-destructive text-sm">{status.error}</p>}
      </CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-muted/40 flex flex-col rounded-lg border p-2.5">
      <span className="text-muted-foreground text-[10px] uppercase tracking-wide">{label}</span>
      <span className="text-lg font-semibold tabular-nums">{value}</span>
    </div>
  );
}

function StatusIcon({ status }: { status: string }) {
  if (status === 'COMPLETED') return <CheckCircle2 className="size-4 text-emerald-500" />;
  if (status === 'FAILED') return <AlertCircle className="text-destructive size-4" />;
  if (status === 'RUNNING') return <Loader2 className="text-primary size-4 animate-spin" />;
  return <Clock className="text-muted-foreground size-4" />;
}
