import { DEFAULT_CONTEXT_TOKENS } from '@chatbot-pro/shared/constants';

/** A product discovered on a source page (e-commerce answers). */
export interface CitationProduct {
  name: string;
  description: string | null;
  price: string | null;
  image: string | null;
  url: string;
}

/** Media carried by a source document so answers can show images/products. */
export interface CitationMedia {
  images?: string[];
  product?: CitationProduct;
}

/** A candidate chunk to assemble into the context (already scored + ordered). */
export interface ContextInputChunk {
  chunkId: string;
  documentId: string;
  chunkIndex: number;
  content: string;
  title: string | null;
  url: string | null;
  source: string;
  contentHash: string;
  tokenEstimate: number;
  /** Final relevance score (re-rank if available, else hybrid). */
  score: number;
  /** Images/product details from the source document, when present. */
  media?: CitationMedia | null;
}

/** A source reference attached to an answer. */
export interface Citation {
  documentId: string;
  chunkId: string;
  title: string | null;
  url: string | null;
  source: string;
  score: number;
  /** Images/product details so the client can render a product card. */
  media?: CitationMedia | null;
}

export interface ContextOptions {
  maxTokens?: number;
  /** Merge selected chunks that are adjacent within the same document. */
  mergeAdjacent?: boolean;
}

export interface BuiltContext {
  context: string;
  citations: Citation[];
  usedChunkIds: string[];
  totalTokens: number;
}

interface ContextBlock {
  documentId: string;
  chunkId: string;
  title: string | null;
  url: string | null;
  source: string;
  content: string;
  score: number;
  tokenEstimate: number;
  chunkIds: string[];
  media?: CitationMedia | null;
}

/**
 * Context Builder: from scored chunks, drop duplicates, take the most relevant
 * within a token budget, optionally merge adjacent chunks of the same document,
 * order by relevance, and render a citation-numbered context block plus the
 * citation list.
 */
export function buildContext(
  chunks: ContextInputChunk[],
  options: ContextOptions = {},
): BuiltContext {
  const maxTokens = options.maxTokens ?? DEFAULT_CONTEXT_TOKENS;
  const mergeAdjacent = options.mergeAdjacent ?? true;

  // Sort by relevance, then dedupe identical content (keep the best-scored).
  const ordered = [...chunks].sort((a, b) => b.score - a.score);
  const seenHashes = new Set<string>();
  const seenChunks = new Set<string>();
  const deduped: ContextInputChunk[] = [];
  for (const chunk of ordered) {
    if (seenChunks.has(chunk.chunkId) || seenHashes.has(chunk.contentHash)) continue;
    seenChunks.add(chunk.chunkId);
    seenHashes.add(chunk.contentHash);
    deduped.push(chunk);
  }

  // Fill the token budget (always keep at least the top chunk).
  const selected: ContextInputChunk[] = [];
  let totalTokens = 0;
  for (const chunk of deduped) {
    if (selected.length > 0 && totalTokens + chunk.tokenEstimate > maxTokens) continue;
    selected.push(chunk);
    totalTokens += chunk.tokenEstimate;
  }

  const blocks = mergeAdjacent ? mergeAdjacentChunks(selected) : selected.map(toBlock);
  blocks.sort((a, b) => b.score - a.score);

  const context = blocks
    .map((block, index) => {
      const heading = block.title ?? block.url ?? 'Untitled';
      const location = block.url ? ` (${block.url})` : '';
      return `[${index + 1}] ${heading}${location}\n${block.content}`;
    })
    .join('\n\n');

  const citations: Citation[] = blocks.map((block) => ({
    documentId: block.documentId,
    chunkId: block.chunkId,
    title: block.title,
    url: block.url,
    source: block.source,
    score: block.score,
    media: block.media ?? null,
  }));

  return {
    context,
    citations,
    usedChunkIds: blocks.flatMap((block) => block.chunkIds),
    totalTokens,
  };
}

function toBlock(chunk: ContextInputChunk): ContextBlock {
  return {
    documentId: chunk.documentId,
    chunkId: chunk.chunkId,
    title: chunk.title,
    url: chunk.url,
    source: chunk.source,
    content: chunk.content,
    score: chunk.score,
    tokenEstimate: chunk.tokenEstimate,
    chunkIds: [chunk.chunkId],
    media: chunk.media ?? null,
  };
}

/** Merge selected chunks that are consecutive within the same document. */
function mergeAdjacentChunks(chunks: ContextInputChunk[]): ContextBlock[] {
  const byDocument = new Map<string, ContextInputChunk[]>();
  for (const chunk of chunks) {
    const list = byDocument.get(chunk.documentId);
    if (list) list.push(chunk);
    else byDocument.set(chunk.documentId, [chunk]);
  }

  const blocks: ContextBlock[] = [];
  for (const group of byDocument.values()) {
    group.sort((a, b) => a.chunkIndex - b.chunkIndex);
    let current: ContextBlock | null = null;
    let previousIndex = -Infinity;

    for (const chunk of group) {
      if (current && chunk.chunkIndex === previousIndex + 1) {
        // Anchor the citation to the highest-scoring chunk in the block.
        if (chunk.score > current.score) {
          current.chunkId = chunk.chunkId;
          current.score = chunk.score;
        }
        current.content += `\n\n${chunk.content}`;
        current.tokenEstimate += chunk.tokenEstimate;
        current.chunkIds.push(chunk.chunkId);
      } else {
        if (current) blocks.push(current);
        current = toBlock(chunk);
      }
      previousIndex = chunk.chunkIndex;
    }
    if (current) blocks.push(current);
  }

  return blocks;
}
