import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  CohereRerankProvider,
  NoopRerankProvider,
  createRerankProvider,
  type RerankDocument,
} from './provider';

const docs: RerankDocument[] = [
  { id: 'x', text: 'alpha' },
  { id: 'y', text: 'beta' },
  { id: 'z', text: 'gamma' },
];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('createRerankProvider', () => {
  it('falls back to the no-op provider when no keys are set', () => {
    const provider = createRerankProvider({});
    expect(provider.name).toBe('none');
    expect(provider.available).toBe(false);
  });

  it('prefers Cohere, then Jina', () => {
    expect(createRerankProvider({ cohereApiKey: 'c' }).name).toBe('cohere');
    expect(createRerankProvider({ jinaApiKey: 'j' }).name).toBe('jina');
    expect(createRerankProvider({ cohereApiKey: 'c', jinaApiKey: 'j' }).name).toBe('cohere');
  });

  it('honors a forced provider when its key is present', () => {
    const provider = createRerankProvider({ provider: 'jina', cohereApiKey: 'c', jinaApiKey: 'j' });
    expect(provider.name).toBe('jina');
  });
});

describe('NoopRerankProvider', () => {
  it('preserves input order with descending scores', async () => {
    const scores = await new NoopRerankProvider().rerank('q', docs);
    expect(scores.map((s) => s.id)).toEqual(['x', 'y', 'z']);
    expect(scores[0]!.score).toBeGreaterThan(scores[1]!.score);
  });
});

describe('CohereRerankProvider', () => {
  it('maps API result indices back to document ids', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          results: [
            { index: 2, relevance_score: 0.95 },
            { index: 0, relevance_score: 0.4 },
          ],
        }),
      })),
    );

    const provider = new CohereRerankProvider({ apiKey: 'test' });
    const scores = await provider.rerank('query', docs);
    expect(scores).toEqual([
      { id: 'z', score: 0.95 },
      { id: 'x', score: 0.4 },
    ]);
  });

  it('throws on a non-ok response (so the caller can fall back)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 429, text: async () => 'rate limited' })),
    );
    const provider = new CohereRerankProvider({ apiKey: 'test' });
    await expect(provider.rerank('query', docs)).rejects.toThrow(/429/);
  });
});
