import { describe, expect, it } from 'vitest';

import { buildContext, type ContextInputChunk } from './builder';

function chunk(
  partial: Partial<ContextInputChunk> & { chunkId: string; score: number },
): ContextInputChunk {
  return {
    documentId: 'doc1',
    chunkIndex: 0,
    content: `content ${partial.chunkId}`,
    title: 'Doc One',
    url: 'https://x.com/1',
    source: 'WEBSITE',
    contentHash: `hash-${partial.chunkId}`,
    tokenEstimate: 50,
    ...partial,
  };
}

describe('buildContext', () => {
  it('orders by score, numbers citations, and returns one citation per block', () => {
    const built = buildContext(
      [
        chunk({ chunkId: 'a', score: 0.4, chunkIndex: 0, documentId: 'd1' }),
        chunk({ chunkId: 'b', score: 0.9, chunkIndex: 0, documentId: 'd2', title: 'Doc Two' }),
      ],
      { mergeAdjacent: false },
    );
    expect(built.citations[0]?.chunkId).toBe('b'); // highest score first
    expect(built.context).toContain('[1] Doc Two');
    expect(built.context).toContain('[2] Doc One');
    expect(built.citations).toHaveLength(2);
  });

  it('removes duplicate content (same hash)', () => {
    const built = buildContext([
      chunk({ chunkId: 'a', score: 0.9, contentHash: 'same' }),
      chunk({ chunkId: 'b', score: 0.5, contentHash: 'same' }),
    ]);
    expect(built.usedChunkIds).toEqual(['a']);
  });

  it('respects the token budget (but always keeps the top chunk)', () => {
    const built = buildContext(
      [
        chunk({ chunkId: 'a', score: 0.9, tokenEstimate: 80, documentId: 'd1' }),
        chunk({ chunkId: 'b', score: 0.8, tokenEstimate: 80, documentId: 'd2' }),
        chunk({ chunkId: 'c', score: 0.7, tokenEstimate: 80, documentId: 'd3' }),
      ],
      { maxTokens: 100, mergeAdjacent: false },
    );
    expect(built.usedChunkIds).toEqual(['a']); // second would exceed 100 tokens
    expect(built.totalTokens).toBe(80);
  });

  it('merges adjacent chunks of the same document into one block', () => {
    const built = buildContext([
      chunk({ chunkId: 'a', score: 0.9, chunkIndex: 0, documentId: 'd1', content: 'first' }),
      chunk({ chunkId: 'b', score: 0.8, chunkIndex: 1, documentId: 'd1', content: 'second' }),
      chunk({ chunkId: 'c', score: 0.7, chunkIndex: 0, documentId: 'd2', content: 'other' }),
    ]);
    // d1's two adjacent chunks merge → 2 blocks total, 2 citations.
    expect(built.citations).toHaveLength(2);
    const merged = built.context;
    expect(merged).toContain('first');
    expect(merged).toContain('second');
    expect(built.usedChunkIds).toContain('a');
    expect(built.usedChunkIds).toContain('b');
  });

  it('handles empty input', () => {
    const built = buildContext([]);
    expect(built.context).toBe('');
    expect(built.citations).toEqual([]);
    expect(built.totalTokens).toBe(0);
  });
});
