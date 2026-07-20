import { DocumentStatus, prisma } from '@chatbot-pro/database';
import { knowledgeEventBus } from '@chatbot-pro/events';
import { chunkDocument } from '@chatbot-pro/rag';
import { vectorRepository } from '@chatbot-pro/search';

import { getEmbeddingService } from './provider';

import type { GeneratedChunk } from '@chatbot-pro/rag';
import type { ChunkRecordInput } from '@chatbot-pro/search';
import type { Logger } from '@chatbot-pro/shared/logger';

export type ProgressReporter = (progress: number, message?: string) => void;

function toChunkRecord(chunk: GeneratedChunk): ChunkRecordInput {
  return {
    chunkIndex: chunk.chunkIndex,
    content: chunk.text,
    markdown: chunk.markdown,
    wordCount: chunk.wordCount,
    charCount: chunk.charCount,
    tokenEstimate: chunk.tokenEstimate,
    contentHash: chunk.contentHash,
    metadata: chunk.metadata as unknown as Record<string, unknown>,
  };
}

/**
 * The Document Processor: clean → chunk → reconcile chunk rows (skipping
 * unchanged hashes). Leaves the document in EMBEDDING state; the embedding job
 * fills in vectors next.
 */
export async function processDocument(
  documentId: string,
  logger: Logger,
  onProgress?: ProgressReporter,
): Promise<void> {
  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    select: {
      id: true,
      storeId: true,
      title: true,
      url: true,
      contentMarkdown: true,
      contentText: true,
    },
  });
  if (!doc) {
    logger.warn('Document not found for processing', { documentId });
    return;
  }

  await prisma.document.update({
    where: { id: documentId },
    data: { status: DocumentStatus.CHUNKING, processingError: null },
  });
  onProgress?.(0.1, 'Chunking');

  const markdown = doc.contentMarkdown ?? doc.contentText ?? '';
  const chunks = chunkDocument({
    markdown,
    url: doc.url,
    ...(doc.title ? { title: doc.title } : {}),
  });

  const { inserted, deleted } = await vectorRepository.syncChunks(
    documentId,
    doc.storeId,
    chunks.map(toChunkRecord),
  );

  await prisma.document.update({
    where: { id: documentId },
    data: { status: DocumentStatus.EMBEDDING, chunkCount: chunks.length },
  });
  knowledgeEventBus.emit('document.chunked', {
    storeId: doc.storeId,
    documentId,
    chunkCount: chunks.length,
  });
  logger.info('Document chunked', { documentId, chunks: chunks.length, inserted, deleted });
  onProgress?.(0.5, 'Chunked');
}

/**
 * Embed a document's pending chunks (those without a vector), store the vectors
 * in pgvector, and mark the document INDEXED.
 */
export async function generateEmbeddings(
  documentId: string,
  logger: Logger,
  onProgress?: ProgressReporter,
): Promise<void> {
  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    select: { id: true, storeId: true },
  });
  if (!doc) {
    logger.warn('Document not found for embedding', { documentId });
    return;
  }

  const pending = await vectorRepository.pendingChunks(documentId);
  if (pending.length > 0) {
    onProgress?.(0.2, `Embedding ${pending.length} chunks`);
    const vectors = await getEmbeddingService().embed(pending.map((chunk) => chunk.content));
    await vectorRepository.storeEmbeddings(
      pending.map((chunk, index) => ({ id: chunk.id, embedding: vectors[index]! })),
    );
  }

  const [chunkCount, vectorCount] = await Promise.all([
    vectorRepository.countChunks(documentId),
    vectorRepository.countVectors(documentId),
  ]);
  await prisma.document.update({
    where: { id: documentId },
    data: {
      status: DocumentStatus.INDEXED,
      chunkCount,
      vectorCount,
      indexedAt: new Date(),
      processingError: null,
    },
  });
  knowledgeEventBus.emit('document.embedded', { storeId: doc.storeId, documentId, vectorCount });
  logger.info('Document indexed', { documentId, chunkCount, vectorCount });
  onProgress?.(1, 'Ready');
}

/** Delete a document and its chunks/vectors (cascade), emitting an event. */
export async function deleteDocument(documentId: string, logger: Logger): Promise<void> {
  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    select: { storeId: true },
  });
  await prisma.document.delete({ where: { id: documentId } }).catch(() => {
    /* already gone */
  });
  if (doc) {
    knowledgeEventBus.emit('document.deleted', { storeId: doc.storeId, documentId });
  }
  logger.info('Document deleted', { documentId });
}
