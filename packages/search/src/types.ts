import type { DocumentSource } from '@chatbot-pro/database';

/** Scope filters applied to every search. */
export interface SearchFilters {
  storeId: string;
  /** Restrict to these knowledge-source types (DB document sources). */
  sources?: DocumentSource[];
  /** Restrict to specific documents. */
  documentIds?: string[];
}

export interface VectorSearchParams extends SearchFilters {
  embedding: number[];
  topK: number;
  /** Minimum cosine similarity (0..1). */
  minSimilarity: number;
}

export interface KeywordSearchParams extends SearchFilters {
  query: string;
  topK: number;
}

/** A single chunk hit from either search arm. `score` is the arm's raw score
 * (cosine similarity for vector, ts_rank_cd for keyword). */
export interface SearchHit {
  chunkId: string;
  documentId: string;
  storeId: string;
  chunkIndex: number;
  content: string;
  markdown: string | null;
  contentHash: string;
  tokenEstimate: number;
  metadata: Record<string, unknown> | null;
  url: string | null;
  title: string | null;
  source: DocumentSource;
  /** Document-level media (images + product details) for rich answers. */
  media: Record<string, unknown> | null;
  score: number;
}

/** A fused hit carrying per-arm scores + the combined hybrid score. */
export interface HybridHit extends SearchHit {
  vectorScore: number | null;
  keywordScore: number | null;
  vectorNorm: number;
  keywordNorm: number;
  hybridScore: number;
}

export interface HybridWeights {
  vectorWeight: number;
  keywordWeight: number;
}
