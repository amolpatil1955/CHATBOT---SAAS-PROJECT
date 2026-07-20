import { prisma } from '@chatbot-pro/database';

import type { KeywordSearchParams, SearchFilters, SearchHit, VectorSearchParams } from './types';
import type { DocumentSource } from '@chatbot-pro/database';

interface RawRow {
  chunkId: string;
  documentId: string;
  storeId: string;
  chunkIndex: number;
  content: string;
  markdown: string | null;
  contentHash: string;
  tokenEstimate: number;
  metadata: Record<string, unknown> | null;
  url: string | null;
  title: string | null;
  source: DocumentSource;
  media: Record<string, unknown> | null;
  score: number | string;
}

/** Accumulates positional parameters for a prepared statement. */
class ParamBuilder {
  readonly params: unknown[] = [];
  add(value: unknown): string {
    this.params.push(value);
    return `$${this.params.length}`;
  }
}

/** Store + status + optional source/document scope, shared by both arms. */
function scopeClause(builder: ParamBuilder, filters: SearchFilters): string {
  const clauses = [`dc."storeId" = ${builder.add(filters.storeId)}`, `d.status = 'INDEXED'`];
  if (filters.sources && filters.sources.length > 0) {
    const placeholders = filters.sources.map((source) => builder.add(source)).join(', ');
    clauses.push(`d.source::text IN (${placeholders})`);
  }
  if (filters.documentIds && filters.documentIds.length > 0) {
    const placeholders = filters.documentIds.map((id) => builder.add(id)).join(', ');
    clauses.push(`dc."documentId" IN (${placeholders})`);
  }
  return clauses.join(' AND ');
}

const SELECT_COLUMNS = `
  dc.id AS "chunkId", dc."documentId", dc."storeId", dc."chunkIndex",
  dc.content, dc.markdown, dc."contentHash", dc."tokenEstimate", dc.metadata,
  d.url, d.title, d.source, d.media`;

function toHit(row: RawRow): SearchHit {
  return {
    chunkId: row.chunkId,
    documentId: row.documentId,
    storeId: row.storeId,
    chunkIndex: row.chunkIndex,
    content: row.content,
    markdown: row.markdown,
    contentHash: row.contentHash,
    tokenEstimate: row.tokenEstimate,
    metadata: row.metadata,
    url: row.url,
    title: row.title,
    source: row.source,
    media: row.media,
    score: typeof row.score === 'number' ? row.score : Number(row.score),
  };
}

/**
 * Read-side of pgvector: cosine similarity + Postgres full-text search. Both
 * exclude deleted documents (the JOIN), un-indexed/outdated chunks (status +
 * embedding IS NOT NULL), and scope to a store + optional knowledge sources.
 * All queries are parameterized (prepared).
 */
export class SearchRepository {
  async vectorSearch(params: VectorSearchParams): Promise<SearchHit[]> {
    if (params.embedding.length === 0) return [];
    const builder = new ParamBuilder();
    const embParam = builder.add(`[${params.embedding.join(',')}]`);
    const scope = scopeClause(builder, params);
    const thresholdParam = builder.add(params.minSimilarity);
    const limitParam = builder.add(params.topK);

    const sql = `
      SELECT ${SELECT_COLUMNS},
        1 - (dc.embedding <=> ${embParam}::vector) AS score
      FROM document_chunks dc
      JOIN documents d ON d.id = dc."documentId"
      WHERE ${scope}
        AND dc.embedding IS NOT NULL
        AND 1 - (dc.embedding <=> ${embParam}::vector) >= ${thresholdParam}
      ORDER BY dc.embedding <=> ${embParam}::vector ASC
      LIMIT ${limitParam}`;

    const rows = await prisma.$queryRawUnsafe<RawRow[]>(sql, ...builder.params);
    return rows.map(toHit);
  }

  async keywordSearch(params: KeywordSearchParams): Promise<SearchHit[]> {
    if (params.query.trim() === '') return [];
    const builder = new ParamBuilder();
    const scope = scopeClause(builder, params);
    const queryParam = builder.add(params.query);
    const limitParam = builder.add(params.topK);

    // Conversational queries ("How long does shipping take?") must not require
    // EVERY term (websearch_to_tsquery ANDs them). We build an OR query from the
    // lexemes so any matching term contributes, ranked by ts_rank_cd. The CASE
    // guards all-stopword queries: plainto_tsquery yields an empty query without
    // error, whereas to_tsquery('') would throw.
    const tsQuery = `(
      CASE WHEN plainto_tsquery('english', ${queryParam})::text = ''
           THEN plainto_tsquery('english', ${queryParam})
           ELSE to_tsquery('english', regexp_replace(plainto_tsquery('english', ${queryParam})::text, ' & ', ' | ', 'g'))
      END
    )`;

    const sql = `
      SELECT ${SELECT_COLUMNS},
        ts_rank_cd(to_tsvector('english', dc.content), q.query) AS score
      FROM document_chunks dc
      JOIN documents d ON d.id = dc."documentId"
      CROSS JOIN LATERAL (SELECT ${tsQuery} AS query) q
      WHERE ${scope}
        AND to_tsvector('english', dc.content) @@ q.query
      ORDER BY score DESC
      LIMIT ${limitParam}`;

    const rows = await prisma.$queryRawUnsafe<RawRow[]>(sql, ...builder.params);
    return rows.map(toHit);
  }
}

export const searchRepository = new SearchRepository();
