import { describe, expect, it } from 'vitest';

import { EmbeddingService } from './index';

import type { EmbeddingProvider } from '@chatbot-pro/ai';

class RecordingProvider implements EmbeddingProvider {
  readonly name = 'recording';
  readonly dimensions = 3;
  readonly calls: string[][] = [];
  async embed(input: string[]): Promise<number[][]> {
    this.calls.push(input);
    return input.map((text) => [text.length, 0, 0]);
  }
}

describe('EmbeddingService', () => {
  it('batches unique texts and returns vectors in input order', async () => {
    const provider = new RecordingProvider();
    const service = new EmbeddingService(provider, { batchSize: 2, concurrency: 1 });

    const vectors = await service.embed(['a', 'bb', 'a', 'ccc']);

    expect(vectors.map((vector) => vector[0])).toEqual([1, 2, 1, 3]);
    // Only the 3 unique texts are sent (deduped).
    expect(new Set(provider.calls.flat())).toEqual(new Set(['a', 'bb', 'ccc']));
    expect(provider.calls.length).toBe(2); // batchSize 2 → 2 batches
  });

  it('serves repeats from cache on later calls', async () => {
    const provider = new RecordingProvider();
    const service = new EmbeddingService(provider);
    await service.embed(['hello']);
    provider.calls.length = 0;
    await service.embed(['hello']);
    expect(provider.calls.flat()).toEqual([]);
  });

  it('retries a failing batch with backoff', async () => {
    let attempts = 0;
    const flaky: EmbeddingProvider = {
      name: 'flaky',
      dimensions: 1,
      embed: async (input) => {
        attempts += 1;
        if (attempts < 2) throw new Error('rate limited');
        return input.map(() => [1]);
      },
    };
    const service = new EmbeddingService(flaky, { maxRetries: 3, backoffBaseMs: 1 });
    const vectors = await service.embed(['x']);
    expect(vectors).toEqual([[1]]);
    expect(attempts).toBe(2);
  });
});
