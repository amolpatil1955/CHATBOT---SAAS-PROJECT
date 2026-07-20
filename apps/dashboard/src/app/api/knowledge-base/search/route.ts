import { search } from '@chatbot-pro/core/retrieval';
import { incrementMetric, timeAsync } from '@chatbot-pro/shared/observability';
import { NextResponse } from 'next/server';

import type { SearchOptions } from '@chatbot-pro/core/retrieval';

import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function num(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/** Whitelist + coerce the client-supplied options. */
function toOptions(raw: unknown): SearchOptions {
  const source = (raw ?? {}) as Record<string, unknown>;
  const options: SearchOptions = {};

  const topK = num(source.topK);
  if (topK !== undefined) options.topK = Math.max(1, Math.min(50, Math.trunc(topK)));
  const candidateK = num(source.candidateK);
  if (candidateK !== undefined)
    options.candidateK = Math.max(1, Math.min(100, Math.trunc(candidateK)));
  const minSimilarity = num(source.minSimilarity);
  if (minSimilarity !== undefined) options.minSimilarity = Math.max(0, Math.min(1, minSimilarity));
  const vectorWeight = num(source.vectorWeight);
  if (vectorWeight !== undefined) options.vectorWeight = Math.max(0, Math.min(1, vectorWeight));
  const keywordWeight = num(source.keywordWeight);
  if (keywordWeight !== undefined) options.keywordWeight = Math.max(0, Math.min(1, keywordWeight));
  const contextTokens = num(source.contextTokens);
  if (contextTokens !== undefined)
    options.contextTokens = Math.max(100, Math.min(8000, Math.trunc(contextTokens)));
  if (typeof source.rerank === 'boolean') options.rerank = source.rerank;
  if (Array.isArray(source.sources)) {
    const sources = source.sources.filter((s): s is string => typeof s === 'string');
    if (sources.length > 0) options.sources = sources as NonNullable<SearchOptions['sources']>;
  }

  return options;
}

/** Run the retrieval pipeline. Body: `{ query, options? }`. */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const { query, options } = (body ?? {}) as { query?: unknown; options?: unknown };
  if (typeof query !== 'string' || query.trim() === '') {
    return NextResponse.json({ error: 'A query is required.' }, { status: 400 });
  }

  try {
    // Latency histogram (visible in /api/metrics) around the retrieval pipeline.
    const result = await timeAsync('search_duration_ms', () =>
      search(query.trim(), toOptions(options)),
    );
    incrementMetric('search_requests_total');
    return NextResponse.json(result);
  } catch (error) {
    reportRouteError('search', error, request);
    return NextResponse.json(
      { error: 'Search failed. Check the server logs and database connection.' },
      { status: 500 },
    );
  }
}
