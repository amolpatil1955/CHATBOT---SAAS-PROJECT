import { prisma } from '@chatbot-pro/database';

import type { Prisma } from '@chatbot-pro/database';

/** A chunk row ready to persist (embedding filled in separately). */
export interface ChunkRecordInput {
  chunkIndex: number;
  content: string;
  markdown: string;
  wordCount: number;
  charCount: number;
  tokenEstimate: number;
  contentHash: string;
  metadata: Record<string, unknown>;
}

/** A stored chunk awaiting an embedding. */
export interface PendingChunk {
  id: string;
  content: string;
}

export interface EmbeddingUpdate {
  id: string;
  embedding: number[];
}

const EMBEDDING_UPDATE_BATCH = 100;

/**
 * Build a batched, parameterized `UPDATE … FROM (VALUES …)` that writes a set of
 * pgvector embeddings in one round-trip. Pure — exported for unit testing.
 */
export function buildEmbeddingUpdate(rows: EmbeddingUpdate[]): { sql: string; params: string[] } {
  const values: string[] = [];
  const params: string[] = [];
  rows.forEach((row, index) => {
    const idParam = index * 2 + 1;
    const embParam = index * 2 + 2;
    values.push(`($${idParam}::text, $${embParam}::text)`);
    params.push(row.id, `[${row.embedding.join(',')}]`);
  });
  const sql =
    `UPDATE document_chunks AS dc ` +
    `SET embedding = v.emb::vector, "embeddedAt" = now(), "updatedAt" = now() ` +
    `FROM (VALUES ${values.join(', ')}) AS v(id, emb) ` +
    `WHERE dc.id = v.id`;
  return { sql, params };
}

/**
 * Vector Repository — the pgvector write layer. Chunk rows are created via the
 * typed client (the `Unsupported` vector column stays null); embeddings are then
 * written with parameterized raw SQL in batches. Re-processing is idempotent:
 * unchanged chunk hashes are skipped (never re-embedded) and removed chunks are
 * deleted. Retrieval/similarity queries are a future milestone.
 */
export class VectorRepository {
  /**
   * Reconcile a document's chunk rows with a freshly computed set: delete rows
   * whose hash disappeared, insert new ones (skipping unchanged hashes), and
   * return the chunks still missing an embedding.
   */
  async syncChunks(
    documentId: string,
    storeId: string,
    chunks: ChunkRecordInput[],
  ): Promise<{ inserted: number; deleted: number; pending: PendingChunk[] }> {
    const existing = await prisma.documentChunk.findMany({
      where: { documentId },
      select: { id: true, contentHash: true },
    });
    const existingHashes = new Set(existing.map((chunk) => chunk.contentHash));
    const nextHashes = new Set(chunks.map((chunk) => chunk.contentHash));

    const toDelete = existing
      .filter((chunk) => !nextHashes.has(chunk.contentHash))
      .map((c) => c.id);
    if (toDelete.length > 0) {
      await prisma.documentChunk.deleteMany({ where: { id: { in: toDelete } } });
    }

    const toInsert = chunks.filter((chunk) => !existingHashes.has(chunk.contentHash));
    if (toInsert.length > 0) {
      await prisma.documentChunk.createMany({
        data: toInsert.map((chunk) => ({
          documentId,
          storeId,
          chunkIndex: chunk.chunkIndex,
          content: chunk.content,
          markdown: chunk.markdown,
          wordCount: chunk.wordCount,
          charCount: chunk.charCount,
          tokenEstimate: chunk.tokenEstimate,
          contentHash: chunk.contentHash,
          metadata: chunk.metadata as Prisma.InputJsonValue,
        })),
        skipDuplicates: true,
      });
    }

    const pending = await prisma.$queryRawUnsafe<PendingChunk[]>(
      'SELECT id, content FROM document_chunks WHERE "documentId" = $1 AND embedding IS NULL ORDER BY "chunkIndex"',
      documentId,
    );

    return { inserted: toInsert.length, deleted: toDelete.length, pending };
  }

  /** Chunks for a document that still lack an embedding (in chunk order). */
  async pendingChunks(documentId: string): Promise<PendingChunk[]> {
    return prisma.$queryRawUnsafe<PendingChunk[]>(
      'SELECT id, content FROM document_chunks WHERE "documentId" = $1 AND embedding IS NULL ORDER BY "chunkIndex"',
      documentId,
    );
  }

  /** Write embeddings for a set of chunk ids, batched into single statements. */
  async storeEmbeddings(rows: EmbeddingUpdate[]): Promise<void> {
    for (let i = 0; i < rows.length; i += EMBEDDING_UPDATE_BATCH) {
      const batch = rows.slice(i, i + EMBEDDING_UPDATE_BATCH);
      if (batch.length === 0) continue;
      const { sql, params } = buildEmbeddingUpdate(batch);
      await prisma.$executeRawUnsafe(sql, ...params);
    }
  }

  async deleteByDocument(documentId: string): Promise<number> {
    const { count } = await prisma.documentChunk.deleteMany({ where: { documentId } });
    return count;
  }

  async countChunks(documentId: string): Promise<number> {
    return prisma.documentChunk.count({ where: { documentId } });
  }

  async countVectors(documentId: string): Promise<number> {
    const rows = await prisma.$queryRawUnsafe<{ count: bigint }[]>(
      'SELECT count(embedding)::bigint AS count FROM document_chunks WHERE "documentId" = $1',
      documentId,
    );
    return Number(rows[0]?.count ?? 0);
  }

  /** Store-wide chunk + vector totals (for source-level indexing stats). */
  async storeStats(storeId: string): Promise<{ chunks: number; vectors: number }> {
    const rows = await prisma.$queryRawUnsafe<{ chunks: bigint; vectors: bigint }[]>(
      'SELECT count(*)::bigint AS chunks, count(embedding)::bigint AS vectors FROM document_chunks WHERE "storeId" = $1',
      storeId,
    );
    const row = rows[0];
    return { chunks: Number(row?.chunks ?? 0), vectors: Number(row?.vectors ?? 0) };
  }
}

export const vectorRepository = new VectorRepository();
