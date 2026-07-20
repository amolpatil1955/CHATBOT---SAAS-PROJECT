import { describe, expect, it } from 'vitest';

import { fuseHybrid, minMaxNormalize } from './hybrid';

import type { SearchHit } from './types';

function hit(chunkId: string, score: number): SearchHit {
  return {
    chunkId,
    documentId: `doc-${chunkId}`,
    storeId: 'store',
    chunkIndex: 0,
    content: `content ${chunkId}`,
    markdown: null,
    contentHash: `hash-${chunkId}`,
    tokenEstimate: 10,
    metadata: null,
    url: null,
    title: chunkId,
    source: 'WEBSITE',
    media: null,
    score,
  };
}

describe('minMaxNormalize', () => {
  it('scales to [0,1]', () => {
    expect(minMaxNormalize([1, 3, 5])).toEqual([0, 0.5, 1]);
  });
  it('maps equal values to 1', () => {
    expect(minMaxNormalize([2, 2])).toEqual([1, 1]);
    expect(minMaxNormalize([5])).toEqual([1]);
  });
  it('handles empty input', () => {
    expect(minMaxNormalize([])).toEqual([]);
  });
});

describe('fuseHybrid', () => {
  it('combines arms with weights and ranks by hybrid score', () => {
    const vector = [hit('A', 0.9), hit('B', 0.5)];
    const keyword = [hit('B', 0.8), hit('C', 0.2)];
    const fused = fuseHybrid(vector, keyword, { vectorWeight: 0.6, keywordWeight: 0.4 });

    expect(fused.map((h) => h.chunkId)).toEqual(['A', 'B', 'C']);
    const a = fused.find((h) => h.chunkId === 'A')!;
    expect(a.hybridScore).toBeCloseTo(0.6, 5); // vectorNorm 1 * 0.6
    const b = fused.find((h) => h.chunkId === 'B')!;
    expect(b.vectorScore).toBe(0.5);
    expect(b.keywordScore).toBe(0.8);
    expect(b.hybridScore).toBeCloseTo(0.4, 5); // keywordNorm 1 * 0.4
    const c = fused.find((h) => h.chunkId === 'C')!;
    expect(c.vectorScore).toBeNull();
    expect(c.hybridScore).toBeCloseTo(0, 5);
  });

  it('ranks a chunk strong in BOTH arms above single-arm chunks (search quality)', () => {
    const vector = [hit('both', 0.95), hit('vecOnly', 0.9)];
    const keyword = [hit('both', 0.9), hit('kwOnly', 0.85)];
    const fused = fuseHybrid(vector, keyword, { vectorWeight: 0.5, keywordWeight: 0.5 });
    expect(fused[0]?.chunkId).toBe('both');
  });

  it('returns empty when both arms are empty', () => {
    expect(fuseHybrid([], [], { vectorWeight: 0.5, keywordWeight: 0.5 })).toEqual([]);
  });
});
