'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/** Fine-grained ingestion phase (mirrors core/website `WebsitePhase`). */
export type WebsitePhase =
  | 'queued'
  | 'connecting'
  | 'discovering'
  | 'reading'
  | 'extracting'
  | 'chunking'
  | 'embedding'
  | 'saving'
  | 'completed'
  | 'error';

export interface WebsitePage {
  url: string;
  title: string | null;
  wordCount: number;
  status: 'reading' | 'read' | 'indexed' | 'failed';
}

/** Client mirror of core/website `WebsiteSourceView`. */
export interface WebsiteStatus {
  id: string;
  url: string;
  title: string | null;
  description: string | null;
  faviconUrl: string | null;
  screenshotUrl: string | null;
  status: 'QUEUED' | 'CRAWLING' | 'INDEXING' | 'READY' | 'FAILED';
  phase: WebsitePhase;
  engine: 'live' | 'fixture';
  pagesDiscovered: number;
  pagesCrawled: number;
  pagesFailed: number;
  currentUrl: string | null;
  chunkCount: number;
  vectorCount: number;
  tokenCount: number;
  sizeBytes: number;
  pages: WebsitePage[];
  indexing: {
    phase: string;
    documentsTotal: number;
    documentsIndexed: number;
    documentsFailed: number;
    chunks: number;
    vectors: number;
    progress: number;
  };
  error: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  lastIndexedAt: string | null;
  done: boolean;
}

const POLL_MS = 800;

/**
 * Drive a website ingestion: POST to start, then poll the source status until
 * it reaches READY/FAILED, powering the real-time fetch experience.
 */
export function useWebsiteIngest(onDone?: () => void) {
  const [status, setStatus] = useState<WebsiteStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  const stop = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const poll = useCallback(
    async (id: string) => {
      try {
        const res = await fetch(`/api/knowledge-base/website/${encodeURIComponent(id)}`, {
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = (await res.json()) as WebsiteStatus;
        setStatus(data);
        if (data.done) {
          stop();
          doneRef.current?.();
        }
      } catch {
        /* transient — keep polling */
      }
    },
    [stop],
  );

  const start = useCallback(
    async (url: string, maxPages = 25) => {
      setError(null);
      setStatus(null);
      setStarting(true);
      stop();
      try {
        const res = await fetch('/api/knowledge-base/website', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ url, maxPages }),
        });
        if (!res.ok) {
          const d = (await res.json().catch(() => ({}))) as { error?: string };
          setError(d.error ?? 'Could not start the fetch.');
          return;
        }
        const { sourceId } = (await res.json()) as { sourceId: string };
        await poll(sourceId);
        pollRef.current = setInterval(() => void poll(sourceId), POLL_MS);
      } catch {
        setError('Network error — please try again.');
      } finally {
        setStarting(false);
      }
    },
    [poll, stop],
  );

  const reset = useCallback(() => {
    stop();
    setStatus(null);
    setError(null);
  }, [stop]);

  useEffect(() => () => stop(), [stop]);

  return { status, error, starting, start, reset };
}
