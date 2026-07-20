import { buildContext } from '@chatbot-pro/rag';
import { fuseHybrid, searchRepository } from '@chatbot-pro/search';
import {
  DEFAULT_CANDIDATE_K,
  DEFAULT_CONTEXT_TOKENS,
  DEFAULT_KEYWORD_WEIGHT,
  DEFAULT_RERANK_TOP_N,
  DEFAULT_SIMILARITY_THRESHOLD,
  DEFAULT_TOP_K,
  DEFAULT_VECTOR_WEIGHT,
} from '@chatbot-pro/shared/constants';

import { getEmbeddingService } from '../indexing/provider';
import { resolveDashboardStore } from '../store';

import { TtlLruCache } from './cache';
import { getRerankProvider } from './rerank';

import type { DocumentSource } from '@chatbot-pro/database';
import type { Citation, CitationMedia, ContextInputChunk } from '@chatbot-pro/rag';
import type { SearchFilters } from '@chatbot-pro/search';

export interface SearchOptions {
  storeId?: string;
  /** Final results returned + used for context. */
  topK?: number;
  /** Candidates fetched per arm before fusion + re-ranking. */
  candidateK?: number;
  minSimilarity?: number;
  vectorWeight?: number;
  keywordWeight?: number;
  sources?: DocumentSource[];
  documentIds?: string[];
  rerank?: boolean;
  contextTokens?: number;
}

export interface RetrievedChunk {
  chunkId: string;
  documentId: string;
  chunkIndex: number;
  content: string;
  title: string | null;
  url: string | null;
  source: DocumentSource;
  tokenEstimate: number;
  vectorScore: number | null;
  keywordScore: number | null;
  hybridScore: number;
  rerankScore: number | null;
  /** Score used for the final ordering (rerank when available, else hybrid). */
  score: number;
  rank: number;
  /** Images/product details from the source document, when present. */
  media?: CitationMedia | null;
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
  results: RetrievedChunk[];
  citations: Citation[];
  context: string;
  contextTokens: number;
  rerankProvider: string;
  reranked: boolean;
  cached: boolean;
  timings: SearchTimings;
}

const searchCache = new TtlLruCache<SearchResponse>(100, 30_000);

async function timed<T>(fn: () => Promise<T>): Promise<{ result: T; ms: number }> {
  const start = Date.now();
  const result = await fn();
  return { result, ms: Date.now() - start };
}

/**
 * Retrieval pipeline: embed → parallel hybrid search (vector + keyword) → fuse →
 * re-rank (with fallback) → assemble token-bounded context + citations. Results
 * are cached briefly; embeddings are cached by the embedding service.
 */
export async function search(query: string, options: SearchOptions = {}): Promise<SearchResponse> {
  const totalStart = Date.now();

  const storeId = options.storeId ?? (await resolveDashboardStore());
  const topK = options.topK ?? DEFAULT_TOP_K;
  const candidateK = Math.max(options.candidateK ?? DEFAULT_CANDIDATE_K, topK);
  const minSimilarity = options.minSimilarity ?? DEFAULT_SIMILARITY_THRESHOLD;
  const vectorWeight = options.vectorWeight ?? DEFAULT_VECTOR_WEIGHT;
  const keywordWeight = options.keywordWeight ?? DEFAULT_KEYWORD_WEIGHT;
  const doRerank = options.rerank ?? true;
  const contextTokens = options.contextTokens ?? DEFAULT_CONTEXT_TOKENS;

  const cacheKey = JSON.stringify({
    storeId,
    query,
    topK,
    candidateK,
    minSimilarity,
    vectorWeight,
    keywordWeight,
    sources: options.sources ?? null,
    documentIds: options.documentIds ?? null,
    doRerank,
    contextTokens,
  });
  const cachedResponse = searchCache.get(cacheKey);
  if (cachedResponse) return { ...cachedResponse, cached: true };

  const filters: SearchFilters = {
    storeId,
    ...(options.sources ? { sources: options.sources } : {}),
    ...(options.documentIds ? { documentIds: options.documentIds } : {}),
  };

  // ── Query embedding ──────────────────────────────────────────────
  const embedded = await timed(() => getEmbeddingService().embed([query]));
  const embedding = embedded.result[0] ?? [];

  // ── Hybrid search (parallel arms) ────────────────────────────────
  const [vector, keyword] = await Promise.all([
    timed(() =>
      searchRepository.vectorSearch({ ...filters, embedding, topK: candidateK, minSimilarity }),
    ),
    timed(() => searchRepository.keywordSearch({ ...filters, query, topK: candidateK })),
  ]);

  const fused = fuseHybrid(vector.result, keyword.result, { vectorWeight, keywordWeight });
  const candidates = fused.slice(0, candidateK);

  // ── Re-ranking (with graceful fallback) ──────────────────────────
  const provider = getRerankProvider();
  const rerankScores = new Map<string, number>();
  let reranked = false;
  let rerankMs = 0;
  if (doRerank && provider.available && candidates.length > 0) {
    const start = Date.now();
    try {
      const scores = await provider.rerank(
        query,
        candidates.map((candidate) => ({ id: candidate.chunkId, text: candidate.content })),
        Math.min(candidates.length, DEFAULT_RERANK_TOP_N),
      );
      for (const score of scores) rerankScores.set(score.id, score.score);
      reranked = rerankScores.size > 0;
    } catch {
      reranked = false; // fall back to the fused hybrid order
    }
    rerankMs = Date.now() - start;
  }

  const scored = candidates
    .map((candidate) => {
      const rerankScore = rerankScores.has(candidate.chunkId)
        ? rerankScores.get(candidate.chunkId)!
        : null;
      const score = reranked && rerankScore !== null ? rerankScore : candidate.hybridScore;
      return { candidate, rerankScore, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  const results: RetrievedChunk[] = scored.map((item, index) => ({
    chunkId: item.candidate.chunkId,
    documentId: item.candidate.documentId,
    chunkIndex: item.candidate.chunkIndex,
    content: item.candidate.content,
    title: item.candidate.title,
    url: item.candidate.url,
    source: item.candidate.source,
    tokenEstimate: item.candidate.tokenEstimate,
    vectorScore: item.candidate.vectorScore,
    keywordScore: item.candidate.keywordScore,
    hybridScore: item.candidate.hybridScore,
    rerankScore: item.rerankScore,
    score: item.score,
    rank: index + 1,
    media: (item.candidate.media as CitationMedia | null) ?? null,
  }));

  // ── Context assembly ─────────────────────────────────────────────
  const contextInput: ContextInputChunk[] = scored.map((item) => ({
    chunkId: item.candidate.chunkId,
    documentId: item.candidate.documentId,
    chunkIndex: item.candidate.chunkIndex,
    content: item.candidate.content,
    title: item.candidate.title,
    url: item.candidate.url,
    source: item.candidate.source,
    contentHash: item.candidate.contentHash,
    tokenEstimate: item.candidate.tokenEstimate,
    score: item.score,
    // Carries images/product details onto the citation so answers can render a
    // product card (image, name, price, source link).
    media: (item.candidate.media as CitationMedia | null) ?? null,
  }));
  const context = await timed(async () => buildContext(contextInput, { maxTokens: contextTokens }));

  const response: SearchResponse = {
    query,
    storeId,
    results,
    citations: context.result.citations,
    context: context.result.context,
    contextTokens: context.result.totalTokens,
    rerankProvider: provider.name,
    reranked,
    cached: false,
    timings: {
      embeddingMs: embedded.ms,
      vectorMs: vector.ms,
      keywordMs: keyword.ms,
      rerankMs,
      contextMs: context.ms,
      totalMs: Date.now() - totalStart,
    },
  };

  searchCache.set(cacheKey, response);
  return response;
}
