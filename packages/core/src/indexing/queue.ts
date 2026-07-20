import { DocumentStatus, prisma } from '@chatbot-pro/database';
import { createJobQueue } from '@chatbot-pro/jobs';
import { createLogger } from '@chatbot-pro/shared/logger';

import { deleteDocument, generateEmbeddings, processDocument } from './processing';

import type { Prisma } from '@chatbot-pro/database';
import type { JobContext, JobQueue } from '@chatbot-pro/jobs';

export const JOB_PROCESS_DOCUMENT = 'process-document';
export const JOB_GENERATE_EMBEDDINGS = 'generate-embeddings';
export const JOB_REINDEX_DOCUMENT = 'reindex-document';
export const JOB_DELETE_DOCUMENT = 'delete-document';

interface DocumentPayload {
  documentId: string;
}

async function markFailed(documentId: string, error: unknown): Promise<void> {
  await prisma.document
    .update({
      where: { id: documentId },
      data: {
        status: DocumentStatus.FAILED,
        processingError: error instanceof Error ? error.message : String(error),
      },
    })
    .catch(() => {});
}

function buildQueue(): JobQueue {
  const logger = createLogger({ level: 'info', bindings: { service: 'indexing' } });
  const queue = createJobQueue({ concurrency: 3, maxAttempts: 3, backoffBaseMs: 1000, logger });

  // ProcessDocument + ReindexDocument: chunk, then hand off to embeddings.
  const chunkAndQueueEmbeddings = async (
    payload: DocumentPayload,
    context: JobContext,
  ): Promise<void> => {
    try {
      await processDocument(payload.documentId, context.logger, context.reportProgress);
      queue.enqueue<DocumentPayload>(JOB_GENERATE_EMBEDDINGS, { documentId: payload.documentId });
    } catch (error) {
      await markFailed(payload.documentId, error);
      throw error;
    }
  };

  queue.register<DocumentPayload>(JOB_PROCESS_DOCUMENT, chunkAndQueueEmbeddings);
  queue.register<DocumentPayload>(JOB_REINDEX_DOCUMENT, chunkAndQueueEmbeddings);

  queue.register<DocumentPayload>(JOB_GENERATE_EMBEDDINGS, async (payload, context) => {
    try {
      await generateEmbeddings(payload.documentId, context.logger, context.reportProgress);
    } catch (error) {
      await markFailed(payload.documentId, error);
      throw error;
    }
  });

  queue.register<DocumentPayload>(JOB_DELETE_DOCUMENT, async (payload, context) => {
    await deleteDocument(payload.documentId, context.logger);
  });

  return queue;
}

const globalForQueue = globalThis as unknown as { __indexingQueue?: JobQueue };

export const indexingQueue: JobQueue = globalForQueue.__indexingQueue ?? buildQueue();

if (!globalForQueue.__indexingQueue) {
  globalForQueue.__indexingQueue = indexingQueue;
}

export function enqueueProcessDocument(documentId: string): string {
  return indexingQueue.enqueue<DocumentPayload>(JOB_PROCESS_DOCUMENT, { documentId });
}

export function enqueueReindexDocument(documentId: string): string {
  return indexingQueue.enqueue<DocumentPayload>(JOB_REINDEX_DOCUMENT, { documentId });
}

export function enqueueDeleteDocument(documentId: string): string {
  return indexingQueue.enqueue<DocumentPayload>(JOB_DELETE_DOCUMENT, { documentId });
}

/** Enqueue processing for every document matching `where` (e.g. one ingestion). */
export async function enqueueProcessingFor(where: Prisma.DocumentWhereInput): Promise<number> {
  const documents = await prisma.document.findMany({ where, select: { id: true } });
  for (const document of documents) enqueueProcessDocument(document.id);
  return documents.length;
}
