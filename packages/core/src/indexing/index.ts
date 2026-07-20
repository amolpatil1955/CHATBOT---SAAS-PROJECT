/**
 * Indexing use-case: turn ingested documents into embedded, searchable chunks.
 *
 * Triggered by any ingestion source (website via @chatbot-pro/core/website, PDF
 * via @chatbot-pro/core/uploads, Shopify sync). Runs the ProcessDocument →
 * GenerateEmbeddings pipeline as background jobs, persists vectors to pgvector,
 * emits domain events, and exposes aggregate progress.
 */
export {
  enqueueProcessDocument,
  enqueueReindexDocument,
  enqueueDeleteDocument,
  enqueueProcessingFor,
  indexingQueue,
  JOB_PROCESS_DOCUMENT,
  JOB_GENERATE_EMBEDDINGS,
  JOB_REINDEX_DOCUMENT,
  JOB_DELETE_DOCUMENT,
} from './queue';
export { getIndexingProgressFor } from './progress';
export type { IndexingProgress, IndexingPhase } from './progress';
export { processDocument, generateEmbeddings, deleteDocument } from './processing';
export type { ProgressReporter } from './processing';
export { getEmbeddingService } from './provider';
