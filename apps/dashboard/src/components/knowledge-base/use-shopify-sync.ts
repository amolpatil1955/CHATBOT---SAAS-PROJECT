'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface SyncIndexing {
  phase: string;
  documentsTotal: number;
  documentsIndexed: number;
  documentsFailed: number;
  chunks: number;
  vectors: number;
  progress: number;
}

export interface SyncStatus {
  jobId: string;
  status: string;
  trigger: string;
  incremental: boolean;
  since: string | null;
  resourceTypes: string[];
  resourcesSynced: number;
  resourcesCreated: number;
  resourcesUpdated: number;
  resourcesDeleted: number;
  resourcesFailed: number;
  currentResource: string | null;
  error: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  indexing: SyncIndexing | null;
}

function indexingSettled(status: SyncStatus): boolean {
  const phase = status.indexing?.phase;
  return !phase || phase === 'ready' || phase === 'error' || phase === 'idle';
}

export function useShopifySync() {
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [jobs, setJobs] = useState<SyncStatus[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadHistory = useCallback(async () => {
    try {
      const response = await fetch('/api/shopify/sync');
      const data = (await response.json()) as { jobs?: SyncStatus[] };
      setJobs(data.jobs ?? []);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    void loadHistory();
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [loadHistory]);

  const poll = useCallback(
    (jobId: string) => {
      if (pollRef.current) clearInterval(pollRef.current);
      pollRef.current = setInterval(() => {
        void fetch(`/api/shopify/sync?jobId=${jobId}`)
          .then((response) => response.json())
          .then((data: SyncStatus) => {
            setStatus(data);
            const done = data.status === 'COMPLETED' || data.status === 'FAILED';
            if (done && indexingSettled(data)) {
              if (pollRef.current) clearInterval(pollRef.current);
              pollRef.current = null;
              setRunning(false);
              void loadHistory();
            }
          })
          .catch(() => undefined);
      }, 1000);
    },
    [loadHistory],
  );

  const start = useCallback(
    async (options: { types?: string[]; incremental?: boolean }) => {
      setError(null);
      setRunning(true);
      setStatus(null);
      try {
        const response = await fetch('/api/shopify/sync', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(options),
        });
        const data = (await response.json()) as { jobId?: string; error?: string };
        if (!response.ok || !data.jobId) {
          setError(data.error ?? 'Failed to start sync.');
          setRunning(false);
          return;
        }
        poll(data.jobId);
      } catch {
        setError('Could not reach the server.');
        setRunning(false);
      }
    },
    [poll],
  );

  return { status, jobs, running, error, start };
}
