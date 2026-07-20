import { prisma } from '@chatbot-pro/database';

import { resolveDashboardStore } from '../store';

export type Granularity = 'day' | 'week' | 'month';

export interface TimePoint {
  date: string;
  value: number;
}

export interface ModelUsage {
  model: string;
  messages: number;
  tokens: number;
  costUsd: number;
}

export interface TopQuestion {
  question: string;
  count: number;
}

export interface DocumentRef {
  documentId: string;
  title: string;
  source: string;
  refs: number;
}

export interface CoverageRow {
  source: string;
  total: number;
  indexed: number;
  chunks: number;
  vectors: number;
}

export interface AnalyticsOverview {
  rangeDays: number;
  granularity: Granularity;
  generatedAt: string;
  visitors: number;
  conversations: number;
  messages: number;
  userMessages: number;
  assistantMessages: number;
  tokens: { input: number; output: number; total: number };
  costUsd: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  resolutionRate: number;
  failedCount: number;
  unansweredCount: number;
  avgTopScore: number;
  confidentRate: number;
  deltas: { conversations: number; messages: number; costUsd: number; avgLatencyMs: number };
  series: {
    conversations: TimePoint[];
    messages: TimePoint[];
    tokens: TimePoint[];
    costUsd: TimePoint[];
  };
  modelUsage: ModelUsage[];
  topQuestions: TopQuestion[];
  topDocuments: DocumentRef[];
  topProducts: DocumentRef[];
  knowledgeCoverage: CoverageRow[];
  totalDocuments: number;
  indexedDocuments: number;
  totalChunks: number;
  totalVectors: number;
}

interface ScalarRow {
  assistant: number;
  failed: number;
  confident: number;
  unanswered: number;
  avg_top_score: number;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  cost_usd: number;
  avg_latency: number;
  p95_latency: number;
}

interface SeriesRow {
  bucket: Date;
  conversations: number;
  messages: number;
  tokens: number;
  cost_usd: number;
}

function toNum(value: unknown): number {
  return typeof value === 'bigint'
    ? Number(value)
    : typeof value === 'number'
      ? value
      : Number(value ?? 0);
}

function pctDelta(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

/**
 * Comprehensive, production analytics for a store over `rangeDays`. Aggregates
 * conversations, messages, tokens, cost, latency (avg + p95), resolution/answer
 * quality, per-model usage, top questions, top cited documents/products,
 * knowledge coverage, and a time series at the requested granularity — plus
 * period-over-period deltas. All figures come from live data.
 */
export async function getAnalyticsOverview(
  storeId?: string,
  options: { rangeDays?: number; granularity?: Granularity } = {},
): Promise<AnalyticsOverview> {
  const resolvedStoreId = storeId ?? (await resolveDashboardStore());
  const rangeDays = Math.max(1, Math.min(365, options.rangeDays ?? 30));
  const granularity: Granularity =
    options.granularity ?? (rangeDays > 120 ? 'month' : rangeDays > 30 ? 'week' : 'day');

  const now = Date.now();
  const since = new Date(now - rangeDays * 86_400_000);
  const prevSince = new Date(now - 2 * rangeDays * 86_400_000);

  const [
    visitorsRow,
    conversations,
    prevConversations,
    userMessages,
    scalarRows,
    prevScalarRows,
    seriesRows,
    modelGroups,
    topQuestionRows,
    topDocRows,
    coverageRows,
    docTotals,
  ] = await Promise.all([
    prisma.$queryRawUnsafe<{ visitors: number }[]>(
      `SELECT count(DISTINCT "visitorId")::int AS visitors FROM conversations
        WHERE "storeId" = $1 AND "createdAt" >= $2 AND "visitorId" IS NOT NULL`,
      resolvedStoreId,
      since,
    ),
    prisma.conversation.count({ where: { storeId: resolvedStoreId, createdAt: { gte: since } } }),
    prisma.conversation.count({
      where: { storeId: resolvedStoreId, createdAt: { gte: prevSince, lt: since } },
    }),
    prisma.message.count({
      where: {
        conversation: { storeId: resolvedStoreId },
        role: 'USER',
        createdAt: { gte: since },
      },
    }),
    prisma.$queryRawUnsafe<ScalarRow[]>(scalarQuery(), resolvedStoreId, since),
    prisma.$queryRawUnsafe<ScalarRow[]>(scalarQuery(true), resolvedStoreId, prevSince, since),
    prisma.$queryRawUnsafe<SeriesRow[]>(seriesQuery(granularity), resolvedStoreId, since),
    prisma.message.groupBy({
      by: ['model'],
      where: {
        conversation: { storeId: resolvedStoreId },
        role: 'ASSISTANT',
        createdAt: { gte: since },
      },
      _count: true,
      _sum: { totalTokens: true, costUsd: true },
    }),
    prisma.$queryRawUnsafe<{ question: string; count: number }[]>(
      `SELECT lower(btrim(m.content)) AS question, count(*)::int AS count
         FROM messages m JOIN conversations c ON c.id = m."conversationId"
        WHERE c."storeId" = $1 AND m.role = 'USER' AND m."createdAt" >= $2
        GROUP BY lower(btrim(m.content))
        ORDER BY count DESC LIMIT 10`,
      resolvedStoreId,
      since,
    ),
    prisma.$queryRawUnsafe<
      { documentId: string; title: string | null; source: string; refs: number }[]
    >(
      `SELECT d.id AS "documentId", d.title, d.source::text AS source, count(*)::int AS refs
         FROM messages m
         JOIN conversations c ON c.id = m."conversationId"
         CROSS JOIN LATERAL unnest(m."retrievedChunkIds") AS chunk_id
         JOIN document_chunks dc ON dc.id = chunk_id
         JOIN documents d ON d.id = dc."documentId"
        WHERE c."storeId" = $1 AND m.role = 'ASSISTANT' AND m."createdAt" >= $2
        GROUP BY d.id, d.title, d.source
        ORDER BY refs DESC LIMIT 20`,
      resolvedStoreId,
      since,
    ),
    prisma.$queryRawUnsafe<CoverageRow[]>(
      `SELECT source::text AS source,
              count(*)::int AS total,
              count(*) FILTER (WHERE status = 'INDEXED')::int AS indexed,
              coalesce(sum("chunkCount"),0)::int AS chunks,
              coalesce(sum("vectorCount"),0)::int AS vectors
         FROM documents WHERE "storeId" = $1
        GROUP BY source ORDER BY total DESC`,
      resolvedStoreId,
    ),
    prisma.document.aggregate({
      where: { storeId: resolvedStoreId },
      _count: { _all: true },
      _sum: { chunkCount: true, vectorCount: true },
    }),
  ]);

  const scalar = scalarRows[0];
  const prevScalar = prevScalarRows[0];
  const assistant = toNum(scalar?.assistant);
  const indexedDocuments = coverageRows.reduce((sum, row) => sum + toNum(row.indexed), 0);

  const topDocuments: DocumentRef[] = topDocRows.map((row) => ({
    documentId: row.documentId,
    title: row.title ?? 'Untitled',
    source: row.source,
    refs: toNum(row.refs),
  }));

  return {
    rangeDays,
    granularity,
    generatedAt: new Date(now).toISOString(),
    visitors: toNum(visitorsRow[0]?.visitors),
    conversations,
    messages: userMessages + assistant,
    userMessages,
    assistantMessages: assistant,
    tokens: {
      input: toNum(scalar?.input_tokens),
      output: toNum(scalar?.output_tokens),
      total: toNum(scalar?.total_tokens),
    },
    costUsd: toNum(scalar?.cost_usd),
    avgLatencyMs: Math.round(toNum(scalar?.avg_latency)),
    p95LatencyMs: Math.round(toNum(scalar?.p95_latency)),
    resolutionRate: assistant > 0 ? toNum(scalar?.confident) / assistant : 0,
    failedCount: toNum(scalar?.failed),
    unansweredCount: toNum(scalar?.unanswered),
    avgTopScore: toNum(scalar?.avg_top_score),
    confidentRate: assistant > 0 ? toNum(scalar?.confident) / assistant : 0,
    deltas: {
      conversations: pctDelta(conversations, prevConversations),
      messages: pctDelta(userMessages + assistant, toNum(prevScalar?.assistant)),
      costUsd: pctDelta(toNum(scalar?.cost_usd), toNum(prevScalar?.cost_usd)),
      avgLatencyMs: pctDelta(toNum(scalar?.avg_latency), toNum(prevScalar?.avg_latency)),
    },
    series: {
      conversations: seriesRows.map((row) => ({
        date: row.bucket.toISOString().slice(0, 10),
        value: toNum(row.conversations),
      })),
      messages: seriesRows.map((row) => ({
        date: row.bucket.toISOString().slice(0, 10),
        value: toNum(row.messages),
      })),
      tokens: seriesRows.map((row) => ({
        date: row.bucket.toISOString().slice(0, 10),
        value: toNum(row.tokens),
      })),
      costUsd: seriesRows.map((row) => ({
        date: row.bucket.toISOString().slice(0, 10),
        value: Number(toNum(row.cost_usd).toFixed(4)),
      })),
    },
    modelUsage: modelGroups
      .map((group) => ({
        model: group.model ?? 'unknown',
        messages: group._count,
        tokens: group._sum.totalTokens ?? 0,
        costUsd: group._sum.costUsd ?? 0,
      }))
      .sort((a, b) => b.messages - a.messages),
    topQuestions: topQuestionRows.map((row) => ({
      question: row.question,
      count: toNum(row.count),
    })),
    topDocuments,
    topProducts: topDocuments.filter((doc) => doc.source === 'SHOPIFY_PRODUCT'),
    knowledgeCoverage: coverageRows.map((row) => ({
      source: row.source,
      total: toNum(row.total),
      indexed: toNum(row.indexed),
      chunks: toNum(row.chunks),
      vectors: toNum(row.vectors),
    })),
    totalDocuments: docTotals._count._all,
    indexedDocuments,
    totalChunks: docTotals._sum.chunkCount ?? 0,
    totalVectors: docTotals._sum.vectorCount ?? 0,
  };
}

/** Scalar aggregate over assistant messages (optionally bounded by an upper date). */
function scalarQuery(bounded = false): string {
  const upper = bounded ? 'AND m."createdAt" < $3' : '';
  return `SELECT
      count(*) FILTER (WHERE m.role = 'ASSISTANT')::int AS assistant,
      count(*) FILTER (WHERE m.role = 'ASSISTANT' AND m.error IS NOT NULL)::int AS failed,
      count(*) FILTER (WHERE m.role = 'ASSISTANT' AND m.metadata->>'confident' = 'true')::int AS confident,
      count(*) FILTER (WHERE m.role = 'ASSISTANT' AND m.metadata->>'confident' = 'false')::int AS unanswered,
      coalesce(avg((m.metadata->>'topScore')::float) FILTER (WHERE m.metadata ? 'topScore'), 0) AS avg_top_score,
      coalesce(sum(m."inputTokens"), 0)::int AS input_tokens,
      coalesce(sum(m."outputTokens"), 0)::int AS output_tokens,
      coalesce(sum(m."totalTokens"), 0)::int AS total_tokens,
      coalesce(sum(m."costUsd"), 0) AS cost_usd,
      coalesce(avg(m."latencyMs"), 0) AS avg_latency,
      coalesce(percentile_cont(0.95) WITHIN GROUP (ORDER BY m."latencyMs"), 0) AS p95_latency
    FROM messages m JOIN conversations c ON c.id = m."conversationId"
    WHERE c."storeId" = $1 AND m."createdAt" >= $2 ${upper}`;
}

/** Time series bucketed at the requested granularity. */
function seriesQuery(granularity: Granularity): string {
  return `SELECT date_trunc('${granularity}', m."createdAt") AS bucket,
            count(DISTINCT m."conversationId")::int AS conversations,
            count(*)::int AS messages,
            coalesce(sum(m."totalTokens"), 0)::int AS tokens,
            coalesce(sum(m."costUsd"), 0) AS cost_usd
       FROM messages m JOIN conversations c ON c.id = m."conversationId"
      WHERE c."storeId" = $1 AND m."createdAt" >= $2
      GROUP BY bucket ORDER BY bucket ASC`;
}
