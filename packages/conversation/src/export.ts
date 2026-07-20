import type { ConversationRecord, MessageRecord } from './types';

/** Render a conversation and its messages as portable Markdown. */
export function conversationToMarkdown(
  conversation: ConversationRecord,
  messages: MessageRecord[],
): string {
  const lines: string[] = [];
  lines.push(`# ${conversation.title ?? 'Conversation'}`);
  lines.push('');
  lines.push(`- **ID:** ${conversation.id}`);
  lines.push(`- **State:** ${conversation.state}`);
  if (conversation.model) lines.push(`- **Model:** ${conversation.model}`);
  lines.push(`- **Messages:** ${conversation.messageCount}`);
  lines.push(`- **Tokens:** ${conversation.totalTokens}`);
  lines.push(`- **Est. cost:** $${conversation.totalCostUsd.toFixed(4)}`);
  lines.push(`- **Created:** ${conversation.createdAt}`);
  lines.push('');
  if (conversation.summary) {
    lines.push('## Summary');
    lines.push('');
    lines.push(conversation.summary);
    lines.push('');
  }
  lines.push('## Transcript');
  lines.push('');

  for (const message of messages) {
    const who =
      message.role === 'USER' ? 'User' : message.role === 'ASSISTANT' ? 'Assistant' : 'System';
    lines.push(`### ${who} · ${message.createdAt}`);
    lines.push('');
    lines.push(message.content);
    lines.push('');
    if (message.citations && message.citations.length > 0) {
      lines.push('**Sources:**');
      message.citations.forEach((citation, index) => {
        const label = citation.title ?? citation.url ?? citation.documentId;
        lines.push(`${index + 1}. ${label}${citation.url ? ` — ${citation.url}` : ''}`);
      });
      lines.push('');
    }
  }

  return lines.join('\n');
}

/** Serialize a conversation and its messages as a structured JSON export. */
export function conversationToJson(
  conversation: ConversationRecord,
  messages: MessageRecord[],
): { conversation: ConversationRecord; messages: MessageRecord[]; exportedAt: string } {
  return {
    conversation,
    messages,
    exportedAt: new Date().toISOString(),
  };
}
