import { describe, expect, it } from 'vitest';

import {
  acceptsSamplingParams,
  CONTEXT_BLOCK_CLOSE,
  CONTEXT_BLOCK_OPEN,
  GROUNDED_NO_ANSWER,
  providerForModel,
} from './models';
import { estimateCostUsd, getModelPricing } from './pricing';
import { GroundedFallbackChatProvider } from './providers/grounded';
import { estimateTokens } from './tokens';

import type { ChatStreamEvent } from './types';

function systemWith(passages: { title: string; text: string }[]): string {
  const body = passages
    .map(
      (passage, index) =>
        `[${index + 1}] ${passage.title} (https://example.com/${index})\n${passage.text}`,
    )
    .join('\n\n');
  return `Rules go here.\n\n${CONTEXT_BLOCK_OPEN}\n${body}\n${CONTEXT_BLOCK_CLOSE}`;
}

describe('GroundedFallbackChatProvider', () => {
  const provider = new GroundedFallbackChatProvider();

  it('composes a cited, grounded answer from the passages', async () => {
    const system = systemWith([
      {
        title: 'Financing',
        text: 'We offer competitive mortgage rates and fast pre-approval. Pre-approval takes 48 hours.',
      },
      { title: 'Buying Guide', text: 'A financing checklist covers budget and lender options.' },
    ]);
    const result = await provider.complete({
      model: 'x',
      system,
      messages: [{ role: 'user', content: 'What financing options are available?' }],
    });
    expect(result.content).toContain('[1]');
    expect(result.content.toLowerCase()).toContain('mortgage');
    expect(result.finishReason).toBe('stop');
    expect(result.usage.outputTokens).toBeGreaterThan(0);
  });

  it('never invents an answer when there is no context', async () => {
    const result = await provider.complete({
      model: 'x',
      system: 'no knowledge block present',
      messages: [{ role: 'user', content: 'hello' }],
    });
    expect(result.content).toBe(GROUNDED_NO_ANSWER);
  });

  it('streams deltas followed by a single done event', async () => {
    const system = systemWith([{ title: 'A', text: 'Alpha beta gamma delta.' }]);
    const events: ChatStreamEvent[] = [];
    for await (const event of provider.stream({
      model: 'x',
      system,
      messages: [{ role: 'user', content: 'alpha' }],
    })) {
      events.push(event);
    }
    expect(events.filter((event) => event.type === 'delta').length).toBeGreaterThan(0);
    expect(events.at(-1)?.type).toBe('done');
  });
});

describe('pricing, tokens, and model routing', () => {
  it('estimates USD cost from token usage', () => {
    const cost = estimateCostUsd('claude-sonnet-5', {
      inputTokens: 1_000_000,
      outputTokens: 1_000_000,
    });
    expect(cost.inputCostUsd).toBeCloseTo(3);
    expect(cost.outputCostUsd).toBeCloseTo(15);
    expect(cost.totalCostUsd).toBeCloseTo(18);
  });

  it('prices the offline grounded model at zero', () => {
    expect(getModelPricing('grounded-extractive').inputPerMTok).toBe(0);
  });

  it('estimates tokens at roughly 4 chars/token', () => {
    expect(estimateTokens('abcd')).toBe(1);
    expect(estimateTokens('')).toBe(0);
  });

  it('routes model ids to providers and gates sampling params', () => {
    expect(providerForModel('gpt-4o')).toBe('openai');
    expect(providerForModel('claude-sonnet-5')).toBe('anthropic');
    expect(providerForModel('grounded-extractive')).toBe('grounded');
    expect(acceptsSamplingParams('claude-sonnet-5')).toBe(false);
    expect(acceptsSamplingParams('gpt-4o')).toBe(true);
  });
});
