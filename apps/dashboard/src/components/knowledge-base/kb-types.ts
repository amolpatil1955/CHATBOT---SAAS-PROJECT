export type SourceKind = 'website' | 'file' | 'shopify' | 'manual';
export type SourceStatus = 'indexed' | 'processing' | 'failed' | 'empty';

/** Client mirror of core `KnowledgeSource` (from /api/knowledge-base/sources). */
export interface KnowledgeSourceView {
  id: string;
  kind: SourceKind;
  name: string;
  detail: string;
  status: SourceStatus;
  documents: number;
  chunks: number;
  embeddings: number;
  tokens: number;
  sizeBytes: number | null;
  /** Distinct images discovered while training (website sources only). */
  imageCount: number | null;
  lastIndexedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
