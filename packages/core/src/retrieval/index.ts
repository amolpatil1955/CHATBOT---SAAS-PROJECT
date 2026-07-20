/**
 * Retrieval use-case: turn a question into ranked, cited context.
 *
 * Embed → hybrid search (vector + keyword) → fuse → re-rank (with fallback) →
 * token-bounded context + citations. Apps call `search()`; they never touch the
 * vector store, re-ranker, or embedding provider directly.
 */
export { search } from './service';
export type { SearchOptions, SearchResponse, RetrievedChunk, SearchTimings } from './service';
export { getRerankProvider } from './rerank';
