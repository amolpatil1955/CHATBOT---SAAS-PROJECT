import { describe, expect, it } from 'vitest';

import { buildEmbeddingUpdate } from './vector-repository';

describe('buildEmbeddingUpdate', () => {
  it('builds a parameterized batched UPDATE with vector casts', () => {
    const { sql, params } = buildEmbeddingUpdate([
      { id: 'a', embedding: [0.1, 0.2] },
      { id: 'b', embedding: [0.3] },
    ]);

    expect(sql).toContain('UPDATE document_chunks');
    expect(sql).toContain('v.emb::vector');
    expect(sql).toContain('($1::text, $2::text)');
    expect(sql).toContain('($3::text, $4::text)');
    expect(params).toEqual(['a', '[0.1,0.2]', 'b', '[0.3]']);
  });

  it('handles a single row', () => {
    const { sql, params } = buildEmbeddingUpdate([{ id: 'only', embedding: [1, 2, 3] }]);
    expect(sql).toContain('($1::text, $2::text)');
    expect(params).toEqual(['only', '[1,2,3]']);
  });
});
