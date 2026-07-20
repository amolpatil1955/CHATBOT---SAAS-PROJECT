import { createHash } from 'node:crypto';

import { DocumentSource, DocumentStatus, prisma } from '@chatbot-pro/database';
import { extractPdfText } from '@chatbot-pro/rag';

import { enqueueDeleteDocument, enqueueProcessDocument, enqueueReindexDocument } from '../indexing';
import { resolveDashboardStore } from '../store';

import { getFileStorage } from './storage';

function sha256(input: Uint8Array | string): string {
  return createHash('sha256').update(input).digest('hex');
}

function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

export interface UploadPdfInput {
  storeId?: string;
  filename: string;
  contentType?: string;
  bytes: Uint8Array;
}

export interface UploadResult {
  fileId: string;
  documentId: string | null;
  duplicate: boolean;
  version: number;
  pageCount: number;
  imageOnly: boolean;
  filename: string;
  sizeBytes: number;
  /** Extracted metadata surfaced to the ingestion UI (null on duplicates). */
  title: string | null;
  author: string | null;
  wordCount: number;
  preview: string;
  sections: string[];
}

export interface UploadedFileView {
  id: string;
  filename: string;
  contentType: string;
  sizeBytes: number;
  version: number;
  pageCount: number | null;
  imageOnly: boolean;
  documentId: string | null;
  documentStatus: string | null;
  chunkCount: number;
  vectorCount: number;
  createdAt: string;
}

/**
 * Ingest a PDF into the knowledge base: dedupe by content hash, version by
 * filename, extract text, persist the bytes, create a Document from the text,
 * and enqueue indexing. Image-only (scanned) PDFs are stored + flagged for OCR
 * but produce no Document until a text layer is available.
 */
export async function uploadPdf(input: UploadPdfInput): Promise<UploadResult> {
  const storeId = input.storeId ?? (await resolveDashboardStore());
  const bytes = input.bytes;
  const fileHash = sha256(bytes);

  // Duplicate detection — identical bytes already ingested.
  const existing = await prisma.uploadedFile.findUnique({
    where: { storeId_fileHash: { storeId, fileHash } },
    select: { id: true, documentId: true, version: true, pageCount: true, imageOnly: true },
  });
  if (existing) {
    return {
      fileId: existing.id,
      documentId: existing.documentId,
      duplicate: true,
      version: existing.version,
      pageCount: existing.pageCount ?? 0,
      imageOnly: existing.imageOnly,
      filename: input.filename,
      sizeBytes: bytes.byteLength,
      title: null,
      author: null,
      wordCount: 0,
      preview: '',
      sections: [],
    };
  }

  // Versioning — increment per filename.
  const prior = await prisma.uploadedFile.findFirst({
    where: { storeId, filename: input.filename },
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  const version = (prior?.version ?? 0) + 1;

  const extraction = await extractPdfText(bytes);

  const storageKey = `${storeId}/${fileHash}.pdf`;
  await getFileStorage().save(storageKey, bytes);

  let documentId: string | null = null;
  if (!extraction.imageOnly) {
    const contentText = extraction.text;
    const document = await prisma.document.create({
      data: {
        store: { connect: { id: storeId } },
        source: DocumentSource.FILE_UPLOAD,
        title: extraction.title ?? input.filename,
        description: extraction.author ? `By ${extraction.author}` : null,
        externalId: `file:${fileHash}`,
        status: DocumentStatus.PENDING,
        contentMarkdown: contentText,
        contentText,
        wordCount: countWords(contentText),
        contentHash: sha256(contentText),
      },
      select: { id: true },
    });
    documentId = document.id;
  }

  const file = await prisma.uploadedFile.create({
    data: {
      store: { connect: { id: storeId } },
      filename: input.filename,
      contentType: input.contentType ?? 'application/pdf',
      sizeBytes: bytes.byteLength,
      fileHash,
      version,
      pageCount: extraction.pageCount,
      storageKey,
      imageOnly: extraction.imageOnly,
      ...(documentId ? { document: { connect: { id: documentId } } } : {}),
    },
    select: { id: true },
  });

  await prisma.store
    .update({ where: { id: storeId }, data: { onboardingPdfsUploaded: true } })
    .catch(() => {});
  if (documentId) enqueueProcessDocument(documentId);

  return {
    fileId: file.id,
    documentId,
    duplicate: false,
    version,
    pageCount: extraction.pageCount,
    imageOnly: extraction.imageOnly,
    filename: input.filename,
    sizeBytes: bytes.byteLength,
    title: extraction.title,
    author: extraction.author,
    wordCount: extraction.wordCount,
    preview: extraction.preview,
    sections: extraction.sections,
  };
}

/** List uploaded files with their document/indexing status. */
export async function listUploads(storeId?: string): Promise<UploadedFileView[]> {
  const resolvedStoreId = storeId ?? (await resolveDashboardStore());
  const rows = await prisma.uploadedFile.findMany({
    where: { storeId: resolvedStoreId },
    orderBy: { createdAt: 'desc' },
    include: { document: { select: { status: true, chunkCount: true, vectorCount: true } } },
  });
  return rows.map((row) => ({
    id: row.id,
    filename: row.filename,
    contentType: row.contentType,
    sizeBytes: row.sizeBytes,
    version: row.version,
    pageCount: row.pageCount,
    imageOnly: row.imageOnly,
    documentId: row.documentId,
    documentStatus: row.document?.status ?? null,
    chunkCount: row.document?.chunkCount ?? 0,
    vectorCount: row.document?.vectorCount ?? 0,
    createdAt: row.createdAt.toISOString(),
  }));
}

/** Delete an uploaded file: remove its bytes, document, chunks, and record. */
export async function deleteUpload(id: string, storeId?: string): Promise<boolean> {
  const resolvedStoreId = storeId ?? (await resolveDashboardStore());
  const file = await prisma.uploadedFile.findUnique({
    where: { id },
    select: { id: true, storeId: true, storageKey: true, documentId: true },
  });
  if (!file || file.storeId !== resolvedStoreId) return false;

  if (file.documentId) enqueueDeleteDocument(file.documentId);
  await getFileStorage()
    .remove(file.storageKey)
    .catch(() => {});
  await prisma.uploadedFile.delete({ where: { id } });
  return true;
}

/** Re-run indexing for an uploaded file's document. */
export async function reindexUpload(id: string, storeId?: string): Promise<boolean> {
  const resolvedStoreId = storeId ?? (await resolveDashboardStore());
  const file = await prisma.uploadedFile.findUnique({
    where: { id },
    select: { storeId: true, documentId: true },
  });
  if (!file || file.storeId !== resolvedStoreId || !file.documentId) return false;
  enqueueReindexDocument(file.documentId);
  return true;
}
