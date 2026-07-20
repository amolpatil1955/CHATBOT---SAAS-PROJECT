/**
 * Uploads use-case: ingest PDF files into the knowledge base with content-hash
 * dedupe, per-filename versioning, text extraction (OCR-ready), byte storage,
 * and auto-indexing. Apps call these; they never touch storage or the database
 * directly.
 */
export { uploadPdf, listUploads, deleteUpload, reindexUpload } from './service';
export type { UploadPdfInput, UploadResult, UploadedFileView } from './service';
export { getFileStorage, LocalFileStorage } from './storage';
export type { FileStorage } from './storage';
