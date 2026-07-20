import { describe, expect, it } from 'vitest';

import { buildMemoryWindow, shouldSummarize, summarizeDialog } from './memory';

import type { MessageRecord } from './types';
import type { MessageRole } from '@chatbot-pro/database';

function msg(id: string, role: MessageRole, content: string): MessageRecord {
  return {
    id,
    conversationId: 'c',
    role,
    content,
    pinned: false,
    retrievedChunkIds: [],
    citations: null,
    promptVersion: null,
    promptHash: null,
    model: null,
    latencyMs: null,
    inputTokens: null,
    outputTokens: null,
    totalTokens: null,
    costUsd: null,
    finishReason: null,
    error: null,
    metadata: null,
    createdAt: '2026-07-14T00:00:00.000Z',
  };
}

describe('buildMemoryWindow', () => {
  it('keeps the most recent turns within the message limit', () => {
    const history = Array.from({ length: 10 }, (_, i) =>
      msg(`m${i}`, i % 2 === 0 ? 'USER' : 'ASSISTANT', `message ${i}`),
    );
    const window = buildMemoryWindow(history, { messageLimit: 4, tokenBudget: 100_000 });
    expect(window.messages.length).toBe(4);
    expect(window.droppedCount).toBe(6);
    expect(window.messages[0]?.content).toBe('message 6');
    expect(window.messages.at(-1)?.content).toBe('message 9');
  });

  it('respects the token budget', () => {
    const big = 'x'.repeat(400); // ~100 tokens each (+4 overhead)
    const history = Array.from({ length: 10 }, (_, i) => msg(`m${i}`, 'USER', big));
    const window = buildMemoryWindow(history, { tokenBudget: 250, messageLimit: 100 });
    expect(window.keptCount).toBe(2);
    expect(window.windowTokens).toBe(208);
  });

  it('maps roles to provider input shape', () => {
    const window = buildMemoryWindow([msg('a', 'USER', 'hi'), msg('b', 'ASSISTANT', 'yo')]);
    expect(window.messages).toEqual([
      { role: 'user', content: 'hi' },
      { role: 'assistant', content: 'yo' },
    ]);
  });
});

describe('summarizeDialog', () => {
  it('produces a bulleted digest of dropped turns', () => {
    const dropped = [
      msg('a', 'USER', 'What are your hours?'),
      msg('b', 'ASSISTANT', 'We are open 9-5.'),
    ];
    const summary = summarizeDialog(null, dropped);
    expect(summary).toContain('User asked');
    expect(summary).toContain('Assistant answered');
  });

  it('stays within the character budget', () => {
    const dropped = Array.from({ length: 50 }, (_, i) => msg(`m${i}`, 'USER', 'x'.repeat(200)));
    const summary = summarizeDialog(null, dropped, 500);
    expect(summary.length).toBeLessThanOrEqual(600);
  });
});

describe('shouldSummarize', () => {
  it('triggers past the threshold', () => {
    expect(shouldSummarize(20, 16)).toBe(true);
    expect(shouldSummarize(4, 16)).toBe(false);
  });
});
