'use client';

import { useEffect, useState } from 'react';

type CheckStatus = 'ok' | 'degraded' | 'down' | 'skipped';

interface HealthResponse {
  status: string;
  checks: Record<string, { status: CheckStatus; latencyMs?: number }>;
}

const LABELS: Record<string, string> = {
  database: 'Database',
  llm: 'AI provider (Groq)',
  cache: 'Cache / queue',
  storage: 'Object storage',
};

const statusMeta: Record<CheckStatus, { label: string; dot: string; text: string }> = {
  ok: {
    label: 'Operational',
    dot: 'bg-emerald-500',
    text: 'text-emerald-600 dark:text-emerald-400',
  },
  degraded: { label: 'Degraded', dot: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400' },
  down: { label: 'Down', dot: 'bg-red-500', text: 'text-red-600 dark:text-red-400' },
  skipped: {
    label: 'Not configured',
    dot: 'bg-muted-foreground/40',
    text: 'text-muted-foreground',
  },
};

/** Live platform status from the real /api/health readiness probe. */
export function SystemHealth() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async (): Promise<void> => {
      try {
        const res = await fetch('/api/health', { cache: 'no-store' });
        const json = (await res.json()) as HealthResponse;
        if (active) setHealth(json);
      } catch {
        if (active) setError(true);
      }
    };
    void load();
    const id = setInterval(load, 30_000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  if (error) return <p className="text-muted-foreground py-4 text-sm">Unable to load status.</p>;
  if (!health) return <p className="text-muted-foreground py-4 text-sm">Checking status…</p>;

  const entries = Object.entries(health.checks);

  return (
    <ul className="divide-border flex flex-col divide-y">
      {entries.map(([key, check]) => {
        const meta = statusMeta[check.status] ?? statusMeta.skipped;
        return (
          <li key={key} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
            <div className="flex min-w-0 flex-col">
              <span className="text-sm font-medium">{LABELS[key] ?? key}</span>
              {check.latencyMs !== undefined ? (
                <span className="text-muted-foreground text-xs">{check.latencyMs}ms</span>
              ) : null}
            </div>
            <span
              className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-medium ${meta.text}`}
            >
              <span className={`size-2 rounded-full ${meta.dot}`} />
              {meta.label}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
