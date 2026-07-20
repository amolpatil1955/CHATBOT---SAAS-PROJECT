-- ============================================================================
-- Performance indexes that Prisma's schema DSL cannot express.
--
-- The vector ANN index and the full-text GIN index target the raw SQL the
-- hybrid retriever runs (see packages/search/src/search-repository.ts). Without
-- them, both vector KNN and keyword search fall back to sequential scans.
--
-- Idempotent (`IF NOT EXISTS`) — run AFTER `prisma db push` on every deploy:
--     pnpm --filter @chatbot-pro/database db:indexes
-- ============================================================================

-- Approximate-nearest-neighbour index for cosine-distance vector search
-- (`ORDER BY embedding <=> $query`). HNSW gives strong recall/latency without a
-- training step; rows with a NULL embedding are simply not indexed.
CREATE INDEX IF NOT EXISTS document_chunks_embedding_hnsw
  ON document_chunks USING hnsw (embedding vector_cosine_ops);

-- Expression GIN index matching `to_tsvector('english', content)` used by the
-- keyword arm of hybrid search, so FTS uses the index instead of recomputing
-- tsvector per row on every query.
CREATE INDEX IF NOT EXISTS document_chunks_content_fts
  ON document_chunks USING gin (to_tsvector('english', content));
