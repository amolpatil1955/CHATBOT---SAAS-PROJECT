import { conversationRepository } from '@chatbot-pro/conversation';
import { prisma } from '@chatbot-pro/database';

import type { McpContext, McpResourceContent, McpResourceRef } from '../types';

/** List knowledge documents + recent conversations as MCP resources. */
export async function listResources(ctx: McpContext): Promise<McpResourceRef[]> {
  const [documents, conversations] = await Promise.all([
    prisma.document.findMany({
      where: { storeId: ctx.storeId, status: 'INDEXED' },
      orderBy: { updatedAt: 'desc' },
      take: 30,
      select: { id: true, title: true, url: true },
    }),
    prisma.conversation.findMany({
      where: { storeId: ctx.storeId },
      orderBy: { lastMessageAt: 'desc' },
      take: 15,
      select: { id: true, title: true },
    }),
  ]);

  return [
    ...documents.map((doc) => ({
      uri: `knowledge://document/${doc.id}`,
      name: doc.title ?? 'Document',
      ...(doc.url ? { description: doc.url } : {}),
      mimeType: 'text/markdown',
    })),
    ...conversations.map((conversation) => ({
      uri: `chatbot://conversation/${conversation.id}`,
      name: conversation.title ?? 'Conversation',
      mimeType: 'text/plain',
    })),
  ];
}

/** Read a resource by URI (store-scoped). Returns null when not found. */
export async function readResource(
  uri: string,
  ctx: McpContext,
): Promise<McpResourceContent | null> {
  const document = /^knowledge:\/\/document\/(.+)$/.exec(uri);
  if (document) {
    const row = await prisma.document.findFirst({
      where: { id: document[1]!, storeId: ctx.storeId },
      select: { contentMarkdown: true, contentText: true },
    });
    if (!row) return null;
    return { uri, mimeType: 'text/markdown', text: row.contentMarkdown ?? row.contentText ?? '' };
  }

  const conversation = /^chatbot:\/\/conversation\/(.+)$/.exec(uri);
  if (conversation) {
    const record = await conversationRepository.get(conversation[1]!, ctx.storeId);
    if (!record) return null;
    const messages = await conversationRepository.getMessages(conversation[1]!, { order: 'asc' });
    const text = messages.map((message) => `${message.role}: ${message.content}`).join('\n\n');
    return { uri, mimeType: 'text/plain', text };
  }

  return null;
}
