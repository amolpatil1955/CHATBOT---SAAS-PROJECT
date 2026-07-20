import { prisma } from '@chatbot-pro/database';

export interface ModelUsage {
  model: string;
  messages: number;
  tokens: number;
  costUsd: number;
}

export interface DailyPoint {
  day: string;
  messages: number;
  tokens: number;
}

export interface ChatAnalytics {
  rangeDays: number;
  totalConversations: number;
  totalMessages: number;
  assistantMessages: number;
  totalTokens: number;
  inputTokens: number;
  outputTokens: number;
  totalCostUsd: number;
  avgLatencyMs: number;
  errorCount: number;
  /** Assistant turns that could not be grounded (low retrieval confidence). */
  unansweredCount: number;
  modelUsage: ModelUsage[];
  daily: DailyPoint[];
}

interface DailyRow {
  day: Date;
  messages: bigint | number;
  tokens: bigint | number;
}

/**
 * Aggregate chat analytics for a store over the trailing `rangeDays` window:
 * volume, tokens, cost, latency, errors, low-confidence answers, per-model
 * usage, and a daily time series. Reads directly from the message store.
 */
export async function getChatAnalytics(storeId: string, rangeDays = 30): Promise<ChatAnalytics> {
  const since = new Date(Date.now() - rangeDays * 24 * 60 * 60 * 1_000);
  const baseWhere = { conversation: { storeId }, createdAt: { gte: since } } as const;
  const assistantWhere = { ...baseWhere, role: 'ASSISTANT' } as const;

  const [
    totalConversations,
    totalMessages,
    assistantAgg,
    modelGroups,
    errorCount,
    unansweredCount,
    dailyRows,
  ] = await Promise.all([
    prisma.conversation.count({ where: { storeId, createdAt: { gte: since } } }),
    prisma.message.count({ where: baseWhere }),
    prisma.message.aggregate({
      where: assistantWhere,
      _count: true,
      _sum: { totalTokens: true, inputTokens: true, outputTokens: true, costUsd: true },
      _avg: { latencyMs: true },
    }),
    prisma.message.groupBy({
      by: ['model'],
      where: assistantWhere,
      _count: true,
      _sum: { totalTokens: true, costUsd: true },
    }),
    prisma.message.count({ where: { ...assistantWhere, NOT: { error: null } } }),
    prisma.message.count({
      where: { ...assistantWhere, metadata: { path: ['confident'], equals: false } },
    }),
    prisma.$queryRawUnsafe<DailyRow[]>(
      `SELECT date_trunc('day', m."createdAt") AS day,
              count(*)::int AS messages,
              coalesce(sum(m."totalTokens"), 0)::int AS tokens
         FROM messages m
         JOIN conversations c ON c.id = m."conversationId"
        WHERE c."storeId" = $1 AND m."createdAt" >= $2
        GROUP BY day
        ORDER BY day ASC`,
      storeId,
      since,
    ),
  ]);

  const modelUsage: ModelUsage[] = modelGroups
    .map((group) => ({
      model: group.model ?? 'unknown',
      messages: group._count,
      tokens: group._sum.totalTokens ?? 0,
      costUsd: group._sum.costUsd ?? 0,
    }))
    .sort((a, b) => b.messages - a.messages);

  const daily: DailyPoint[] = dailyRows.map((row) => ({
    day: row.day.toISOString().slice(0, 10),
    messages: Number(row.messages),
    tokens: Number(row.tokens),
  }));

  return {
    rangeDays,
    totalConversations,
    totalMessages,
    assistantMessages: assistantAgg._count,
    totalTokens: assistantAgg._sum.totalTokens ?? 0,
    inputTokens: assistantAgg._sum.inputTokens ?? 0,
    outputTokens: assistantAgg._sum.outputTokens ?? 0,
    totalCostUsd: assistantAgg._sum.costUsd ?? 0,
    avgLatencyMs: Math.round(assistantAgg._avg.latencyMs ?? 0),
    errorCount,
    unansweredCount,
    modelUsage,
    daily,
  };
}
