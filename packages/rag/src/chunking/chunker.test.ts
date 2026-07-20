import { describe, expect, it } from 'vitest';

import { chunkDocument } from './chunker';

describe('chunkDocument', () => {
  it('splits into multiple chunks with full metadata', () => {
    const markdown = `# Guide\n\n${'This is a sentence about widgets. '.repeat(40)}\n\n${'Another paragraph about gadgets. '.repeat(40)}`;
    const chunks = chunkDocument(
      { markdown, title: 'Guide', url: 'https://x.com/a' },
      { chunkSize: 400, chunkOverlap: 60 },
    );

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.map((chunk) => chunk.chunkIndex)).toEqual(chunks.map((_, index) => index));

    for (const chunk of chunks) {
      expect(chunk.contentHash).toMatch(/^[a-f0-9]{64}$/);
      expect(chunk.charCount).toBe(chunk.text.length);
      expect(chunk.wordCount).toBeGreaterThan(0);
      expect(chunk.tokenEstimate).toBe(Math.ceil(chunk.text.length / 4));
      expect(chunk.markdown.length).toBeGreaterThan(0);
      expect(chunk.metadata.title).toBe('Guide');
      expect(chunk.metadata.url).toBe('https://x.com/a');
    }
  });

  it('never exceeds maxChunkSize, even for one huge block', () => {
    const chunks = chunkDocument(
      { markdown: 'x'.repeat(5000) },
      { chunkSize: 1000, maxChunkSize: 1000 },
    );
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) expect(chunk.markdown.length).toBeLessThanOrEqual(1000);
  });

  it('captures the heading path in metadata', () => {
    const markdown = `# Home\n\n## Pricing\n\n${'Our pricing is simple and fair. '.repeat(30)}`;
    const chunks = chunkDocument({ markdown }, { chunkSize: 400 });
    expect(chunks[0]?.metadata.headings).toContain('Pricing');
  });

  it('returns no chunks for empty content', () => {
    expect(chunkDocument({ markdown: '   \n\n  ' })).toEqual([]);
  });

  it('is deterministic (stable hashes)', () => {
    const input = { markdown: '# A\n\nHello world, this is content.' };
    const first = chunkDocument(input);
    const second = chunkDocument(input);
    expect(first.map((c) => c.contentHash)).toEqual(second.map((c) => c.contentHash));
  });
});
