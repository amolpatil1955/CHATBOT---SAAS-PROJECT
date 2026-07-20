import { estimateTokens } from '@chatbot-pro/ai';
import {
  DEFAULT_MEMORY_MESSAGE_LIMIT,
  DEFAULT_MEMORY_TOKEN_BUDGET,
  DEFAULT_SUMMARY_TRIGGER,
} from '@chatbot-pro/shared/constants';

import type { MessageRecord } from './types';
import type { ChatMessageInput } from '@chatbot-pro/ai';

export interface MemoryOptions {
  /** Token budget for the rolling window of recent turns. */
  tokenBudget?: number;
  /** Hard cap on the number of turns kept in the window. */
  messageLimit?: number;
}

export interface MemoryWindow {
  /** Recent turns that fit the budget, oldest → newest, as provider input. */
  messages: ChatMessageInput[];
  /** Older turns dropped from the front of the window — candidates for summary. */
  dropped: MessageRecord[];
  windowTokens: number;
  keptCount: number;
  droppedCount: number;
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

/**
 * Build the short-term memory window: walk the dialog from newest to oldest,
 * keeping turns until the token budget or message cap is hit, then restore
 * chronological order. Overflow turns are returned so the orchestrator can fold
 * them into the rolling summary.
 */
export function buildMemoryWindow(
  history: MessageRecord[],
  options: MemoryOptions = {},
): MemoryWindow {
  const budget = options.tokenBudget ?? DEFAULT_MEMORY_TOKEN_BUDGET;
  const limit = options.messageLimit ?? DEFAULT_MEMORY_MESSAGE_LIMIT;

  const dialog = history.filter(
    (message) => message.role === 'USER' || message.role === 'ASSISTANT',
  );

  const kept: MessageRecord[] = [];
  let tokens = 0;
  for (let i = dialog.length - 1; i >= 0; i -= 1) {
    const message = dialog[i]!;
    const cost = estimateTokens(message.content) + 4;
    if (kept.length >= limit) break;
    if (tokens + cost > budget && kept.length > 0) break;
    kept.push(message);
    tokens += cost;
  }
  kept.reverse();

  const keptIds = new Set(kept.map((message) => message.id));
  const dropped = dialog.filter((message) => !keptIds.has(message.id));

  const messages: ChatMessageInput[] = kept.map((message) => ({
    role: message.role === 'USER' ? 'user' : 'assistant',
    content: message.content,
  }));

  return {
    messages,
    dropped,
    windowTokens: tokens,
    keptCount: kept.length,
    droppedCount: dropped.length,
  };
}

/**
 * Deterministic, offline rolling summary. Folds newly-dropped turns into the
 * existing summary as a bounded bulleted digest (most recent kept). Keeps memory
 * offline-capable; the orchestrator persists the result on the conversation.
 */
export function summarizeDialog(
  existingSummary: string | null,
  dropped: MessageRecord[],
  maxChars = 1_200,
): string {
  const bullets: string[] = [];
  if (existingSummary && existingSummary.trim() !== '') bullets.push(existingSummary.trim());

  for (const message of dropped) {
    const text = message.content.replace(/\s+/g, ' ').trim();
    if (text === '') continue;
    const lead = message.role === 'USER' ? 'User asked' : 'Assistant answered';
    bullets.push(`- ${lead}: ${truncate(text, 160)}`);
  }

  // Keep the most recent bullets within the character budget.
  const kept: string[] = [];
  let total = 0;
  for (let i = bullets.length - 1; i >= 0; i -= 1) {
    const bullet = bullets[i]!;
    if (total + bullet.length + 1 > maxChars && kept.length > 0) break;
    kept.push(bullet);
    total += bullet.length + 1;
  }
  return kept.reverse().join('\n');
}

/** Whether the conversation is long enough to warrant summarization. */
export function shouldSummarize(messageCount: number, trigger = DEFAULT_SUMMARY_TRIGGER): boolean {
  return messageCount >= trigger;
}
