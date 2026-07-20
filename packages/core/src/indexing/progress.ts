import { prisma } from '@chatbot-pro/database';

import type { DocumentStatus, Prisma } from '@chatbot-pro/database';

export type IndexingPhase = 'idle' | 'processing' | 'chunking' | 'embedding' | 'ready' | 'error';

export interface IndexingProgress {
  phase: IndexingPhase;
  documentsTotal: number;
  documentsIndexed: number;
  documentsFailed: number;
  chunks: number;
  vectors: number;
  /** 0..1, weighted by per-document status. */
  progress: number;
}

const STATUS_WEIGHT: Record<DocumentStatus, number> = {
  PENDING: 0,
  PROCESSING: 0.2,
  CHUNKING: 0.4,
  EMBEDDING: 0.7,
  INDEXED: 1,
  FAILED: 0,
};

/** Aggregate the indexing state of the documents matching `where`. */
export async function getIndexingProgressFor(
  where: Prisma.DocumentWhereInput,
): Promise<IndexingProgress> {
  const grouped = await prisma.document.groupBy({
    by: ['status'],
    where,
    _count: { _all: true },
    _sum: { chunkCount: true, vectorCount: true },
  });

  let total = 0;
  let indexed = 0;
  let failed = 0;
  let chunks = 0;
  let vectors = 0;
  let weighted = 0;
  const present = new Set<DocumentStatus>();

  for (const group of grouped) {
    const count = group._count._all;
    total += count;
    chunks += group._sum.chunkCount ?? 0;
    vectors += group._sum.vectorCount ?? 0;
    weighted += STATUS_WEIGHT[group.status] * count;
    present.add(group.status);
    if (group.status === 'INDEXED') indexed += count;
    if (group.status === 'FAILED') failed += count;
  }

  return {
    phase: computePhase(present, total, indexed, failed),
    documentsTotal: total,
    documentsIndexed: indexed,
    documentsFailed: failed,
    chunks,
    vectors,
    progress: total > 0 ? weighted / total : 0,
  };
}

function computePhase(
  present: Set<DocumentStatus>,
  total: number,
  indexed: number,
  failed: number,
): IndexingPhase {
  if (total === 0) return 'idle';
  const inProgress = total - indexed - failed;
  if (inProgress === 0) return failed === total ? 'error' : 'ready';
  if (present.has('EMBEDDING')) return 'embedding';
  if (present.has('CHUNKING')) return 'chunking';
  return 'processing';
}
