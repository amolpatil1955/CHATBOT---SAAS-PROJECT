import { type Prisma, prisma } from '@chatbot-pro/database';

import type {
  AppendMessageInput,
  ConversationRecord,
  ConversationSearchResult,
  CreateConversationInput,
  ListConversationsOptions,
  MessageRecord,
  StoredCitation,
} from './types';
import type {
  Conversation as ConversationRow,
  ConversationState,
  Message as MessageRow,
} from '@chatbot-pro/database';

function mapConversation(row: ConversationRow): ConversationRecord {
  return {
    id: row.id,
    storeId: row.storeId,
    visitorId: row.visitorId,
    title: row.title,
    state: row.state,
    summary: row.summary,
    agentId: row.agentId,
    model: row.model,
    metadata: row.metadata ?? null,
    messageCount: row.messageCount,
    totalTokens: row.totalTokens,
    totalCostUsd: row.totalCostUsd,
    lastMessageAt: row.lastMessageAt ? row.lastMessageAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapMessage(row: MessageRow): MessageRecord {
  return {
    id: row.id,
    conversationId: row.conversationId,
    role: row.role,
    content: row.content,
    pinned: row.pinned,
    retrievedChunkIds: row.retrievedChunkIds,
    citations: (row.citations as unknown as StoredCitation[] | null) ?? null,
    promptVersion: row.promptVersion,
    promptHash: row.promptHash,
    model: row.model,
    latencyMs: row.latencyMs,
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    totalTokens: row.totalTokens,
    costUsd: row.costUsd,
    finishReason: row.finishReason,
    error: row.error,
    metadata: row.metadata ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Persistence for conversations and messages. Owns all reads/writes plus the
 * denormalized rollups (message count, tokens, cost, last-message time) kept on
 * the conversation row. Everything is store-scoped by the caller.
 */
export const conversationRepository = {
  async create(input: CreateConversationInput): Promise<ConversationRecord> {
    const row = await prisma.conversation.create({
      data: {
        store: { connect: { id: input.storeId } },
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.visitorId !== undefined ? { visitorId: input.visitorId } : {}),
        ...(input.agentId !== undefined ? { agentId: input.agentId } : {}),
        ...(input.model !== undefined ? { model: input.model } : {}),
        ...(input.metadata !== undefined
          ? { metadata: input.metadata as Prisma.InputJsonValue }
          : {}),
      },
    });
    return mapConversation(row);
  },

  async get(conversationId: string, storeId?: string): Promise<ConversationRecord | null> {
    const row = await prisma.conversation.findUnique({ where: { id: conversationId } });
    if (!row) return null;
    if (storeId !== undefined && row.storeId !== storeId) return null;
    return mapConversation(row);
  },

  async list(options: ListConversationsOptions): Promise<ConversationRecord[]> {
    const rows = await prisma.conversation.findMany({
      where: {
        storeId: options.storeId,
        ...(options.state ? { state: options.state } : {}),
      },
      orderBy: [{ lastMessageAt: 'desc' }, { createdAt: 'desc' }],
      take: Math.min(options.limit ?? 50, 200),
      ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
    });
    return rows.map(mapConversation);
  },

  async getMessages(
    conversationId: string,
    options: { limit?: number; order?: 'asc' | 'desc' } = {},
  ): Promise<MessageRecord[]> {
    const rows = await prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: options.order ?? 'asc' },
      ...(options.limit ? { take: options.limit } : {}),
    });
    return rows.map(mapMessage);
  },

  /** Recent USER/ASSISTANT turns (ascending) — the raw material for the memory window. */
  async getDialogMessages(conversationId: string, limit = 50): Promise<MessageRecord[]> {
    const rows = await prisma.message.findMany({
      where: { conversationId, role: { in: ['USER', 'ASSISTANT'] } },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return rows.reverse().map(mapMessage);
  },

  async appendMessage(input: AppendMessageInput): Promise<MessageRecord> {
    const data: Prisma.MessageCreateInput = {
      conversation: { connect: { id: input.conversationId } },
      role: input.role,
      content: input.content,
      ...(input.pinned !== undefined ? { pinned: input.pinned } : {}),
      ...(input.retrievedChunkIds ? { retrievedChunkIds: input.retrievedChunkIds } : {}),
      ...(input.citations
        ? { citations: input.citations as unknown as Prisma.InputJsonValue }
        : {}),
      ...(input.promptVersion !== undefined ? { promptVersion: input.promptVersion } : {}),
      ...(input.promptHash !== undefined ? { promptHash: input.promptHash } : {}),
      ...(input.model !== undefined ? { model: input.model } : {}),
      ...(input.latencyMs !== undefined ? { latencyMs: input.latencyMs } : {}),
      ...(input.inputTokens !== undefined ? { inputTokens: input.inputTokens } : {}),
      ...(input.outputTokens !== undefined ? { outputTokens: input.outputTokens } : {}),
      ...(input.totalTokens !== undefined ? { totalTokens: input.totalTokens } : {}),
      ...(input.costUsd !== undefined ? { costUsd: input.costUsd } : {}),
      ...(input.finishReason !== undefined ? { finishReason: input.finishReason } : {}),
      ...(input.error !== undefined ? { error: input.error } : {}),
      ...(input.metadata !== undefined
        ? { metadata: input.metadata as Prisma.InputJsonValue }
        : {}),
    };

    const [message] = await prisma.$transaction([
      prisma.message.create({ data }),
      prisma.conversation.update({
        where: { id: input.conversationId },
        data: {
          messageCount: { increment: 1 },
          totalTokens: { increment: input.totalTokens ?? 0 },
          totalCostUsd: { increment: input.costUsd ?? 0 },
          lastMessageAt: new Date(),
          ...(input.model ? { model: input.model } : {}),
        },
      }),
    ]);
    return mapMessage(message);
  },

  async updateTitle(conversationId: string, title: string): Promise<void> {
    await prisma.conversation.update({ where: { id: conversationId }, data: { title } });
  },

  /** Shallow-merge a patch into the conversation's JSON metadata (notes, tags, read, visitor). */
  async updateMetadata(
    conversationId: string,
    patch: Record<string, unknown>,
    storeId?: string,
  ): Promise<Record<string, unknown> | null> {
    const row = await prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { metadata: true, storeId: true },
    });
    if (!row) return null;
    if (storeId !== undefined && row.storeId !== storeId) return null;
    const current = (row.metadata as Record<string, unknown> | null) ?? {};
    const next = { ...current, ...patch };
    await prisma.conversation.update({
      where: { id: conversationId },
      data: { metadata: next as Prisma.InputJsonValue },
    });
    return next;
  },

  /** Last message content per conversation, for inbox previews (single round-trip). */
  async lastMessages(conversationIds: string[]): Promise<Map<string, MessageRecord>> {
    if (conversationIds.length === 0) return new Map();
    const rows = await prisma.message.findMany({
      where: { conversationId: { in: conversationIds } },
      orderBy: { createdAt: 'desc' },
    });
    const map = new Map<string, MessageRecord>();
    for (const row of rows) {
      if (!map.has(row.conversationId)) map.set(row.conversationId, mapMessage(row));
    }
    return map;
  },

  async setSummary(conversationId: string, summary: string): Promise<void> {
    await prisma.conversation.update({ where: { id: conversationId }, data: { summary } });
  },

  async setState(conversationId: string, state: ConversationState): Promise<void> {
    await prisma.conversation.update({ where: { id: conversationId }, data: { state } });
  },

  async setPinned(messageId: string, pinned: boolean): Promise<void> {
    await prisma.message.update({ where: { id: messageId }, data: { pinned } });
  },

  async delete(conversationId: string): Promise<void> {
    await prisma.conversation.delete({ where: { id: conversationId } });
  },

  async clearMessages(conversationId: string): Promise<void> {
    await prisma.$transaction([
      prisma.message.deleteMany({ where: { conversationId } }),
      prisma.conversation.update({
        where: { id: conversationId },
        data: {
          messageCount: 0,
          totalTokens: 0,
          totalCostUsd: 0,
          summary: null,
          lastMessageAt: null,
        },
      }),
    ]);
  },

  async search(storeId: string, query: string, limit = 20): Promise<ConversationSearchResult[]> {
    const term = query.trim();
    if (term === '') return [];

    const rows = await prisma.conversation.findMany({
      where: {
        storeId,
        OR: [
          { title: { contains: term, mode: 'insensitive' } },
          { messages: { some: { content: { contains: term, mode: 'insensitive' } } } },
        ],
      },
      orderBy: [{ lastMessageAt: 'desc' }, { createdAt: 'desc' }],
      take: Math.min(limit, 50),
      include: {
        messages: {
          where: { content: { contains: term, mode: 'insensitive' } },
          orderBy: { createdAt: 'asc' },
          take: 1,
        },
      },
    });

    return rows.map((row) => {
      const match = row.messages[0];
      const snippet = match ? match.content.slice(0, 200) : (row.title ?? '');
      const { messages: _messages, ...conversation } = row;
      return { conversation: mapConversation(conversation), snippet };
    });
  },
};
