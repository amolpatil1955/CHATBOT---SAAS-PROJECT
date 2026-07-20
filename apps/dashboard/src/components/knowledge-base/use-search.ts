'use client';

import { useCallback, useState } from 'react';

export interface SearchResultItem {
  chunkId: string;
  documentId: string;
  chunkIndex: number;
  content: string;
  title: string | null;
  url: string | null;
  source: string;
  tokenEstimate: number;
  vectorScore: number | null;
  keywordScore: number | null;
  hybridScore: number;
  rerankScore: number | null;
  score: number;
  rank: number;
}

export interface SearchCitation {
  documentId: string;
  chunkId: string;
  title: string | null;
  url: string | null;
  source: string;
  score: number;
}

export interface SearchTimings {
  embeddingMs: number;
  vectorMs: number;
  keywordMs: number;
  rerankMs: number;
  contextMs: number;
  totalMs: number;
}

export interface SearchResponse {
  query: string;
  storeId: string;
  results: SearchResultItem[];
  citations: SearchCitation[];
  context: string;
  contextTokens: number;
  rerankProvider: string;
  reranked: boolean;
  cached: boolean;
  timings: SearchTimings;
}

export interface SearchParams {
  topK: number;
  vectorWeight: number;
  keywordWeight: number;
  minSimilarity: number;
  rerank: boolean;
}

export function useSearch() {
  const [result, setResult] = useState<SearchResponse | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async (query: string, options: SearchParams) => {
    setRunning(true);
    setError(null);
    try {
      const response = await fetch('/api/knowledge-base/search', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ query, options }),
      });
      const data = (await response.json()) as SearchResponse & { error?: string };
      if (!response.ok) {
        setError(data.error ?? 'Search failed.');
        setResult(null);
        return;
      }
      setResult(data);
    } catch {
      setError('Could not reach the server. Is the database running?');
    } finally {
      setRunning(false);
    }
  }, []);

  return { result, running, error, run };
}
