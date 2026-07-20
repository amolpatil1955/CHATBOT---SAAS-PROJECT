/**
 * @chatbot-pro/search — pgvector storage + retrieval.
 *
 * Write side: the VectorRepository (chunk rows + embeddings). Read side: the
 * SearchRepository (cosine similarity + Postgres full-text search) and the pure
 * hybrid fusion / score-normalization helpers.
 */
export * from './vector-repository';
export * from './search-repository';
export * from './hybrid';
export * from './types';
