import type { DocumentId } from '@chatbot-pro/shared/types';

/** A single similarity-search hit. */
export interface VectorMatch {
  chunkId: string;
  documentId: DocumentId;
  content: string;
  score: number;
}

/**
 * pgvector-backed store — placeholder.
 * Persists embeddings and runs cosine-similarity queries via Prisma raw SQL.
 */
export interface VectorStore {
  upsert(documentId: DocumentId, embeddings: number[][], contents: string[]): Promise<void>;
  query(embedding: number[], topK: number): Promise<VectorMatch[]>;
}
