import { createHash } from 'node:crypto';

import {
  DEFAULT_CHUNK_MAX_SIZE,
  DEFAULT_CHUNK_MIN_SIZE,
  DEFAULT_CHUNK_OVERLAP,
  DEFAULT_CHUNK_SIZE,
} from '@chatbot-pro/shared/constants';

import { cleanMarkdown, countWords, estimateTokens, markdownToText } from './clean';

/** Chunking knobs — all sizes measured in characters. */
export interface ChunkOptions {
  chunkSize?: number;
  chunkOverlap?: number;
  minChunkSize?: number;
  maxChunkSize?: number;
}

export interface ChunkMetadata {
  title?: string;
  url?: string;
  /** Heading path in effect for this chunk. */
  headings: string[];
}

/** A produced chunk with all persisted metadata. */
export interface GeneratedChunk {
  chunkIndex: number;
  text: string;
  markdown: string;
  wordCount: number;
  charCount: number;
  tokenEstimate: number;
  contentHash: string;
  metadata: ChunkMetadata;
}

export interface ChunkDocumentInput {
  markdown: string;
  title?: string;
  url?: string | null;
}

interface Block {
  markdown: string;
  /** Heading path in effect when this block appears. */
  headings: string[];
}

interface ChunkBuffer {
  blocks: string[];
  length: number;
  headings: string[];
}

/** Hard-split an oversized block into <= maxSize pieces, preferring sentence ends. */
function hardSplit(text: string, maxSize: number): string[] {
  if (text.length <= maxSize) return [text];
  const sentences = text.split(/(?<=[.!?])\s+/);
  const pieces: string[] = [];
  let buffer = '';
  for (const sentence of sentences) {
    if (sentence.length > maxSize) {
      if (buffer) {
        pieces.push(buffer);
        buffer = '';
      }
      for (let i = 0; i < sentence.length; i += maxSize) {
        pieces.push(sentence.slice(i, i + maxSize));
      }
      continue;
    }
    if (buffer === '') buffer = sentence;
    else if (buffer.length + 1 + sentence.length <= maxSize) buffer += ` ${sentence}`;
    else {
      pieces.push(buffer);
      buffer = sentence;
    }
  }
  if (buffer) pieces.push(buffer);
  return pieces;
}

/** Split cleaned markdown into blocks, tracking the current heading path. */
function toBlocks(markdown: string, maxSize: number): Block[] {
  const headingPath: string[] = [];
  const blocks: Block[] = [];

  for (const raw of markdown.split(/\n{2,}/)) {
    const segment = raw.trim();
    if (segment === '') continue;

    const headingMatch = /^(#{1,6})\s+(.*)$/.exec(segment);
    if (headingMatch) {
      const level = headingMatch[1]!.length;
      const title = headingMatch[2]!.trim();
      headingPath.splice(level - 1);
      headingPath[level - 1] = title;
    }

    const headings = headingPath.filter(Boolean);
    for (const piece of hardSplit(segment, maxSize)) {
      blocks.push({ markdown: piece, headings: [...headings] });
    }
  }

  return blocks;
}

function makeChunk(
  markdown: string,
  headings: string[],
  index: number,
  input: ChunkDocumentInput,
): GeneratedChunk {
  const text = markdownToText(markdown);
  const metadata: ChunkMetadata = { headings };
  if (input.title) metadata.title = input.title;
  if (input.url) metadata.url = input.url;

  return {
    chunkIndex: index,
    text,
    markdown,
    wordCount: countWords(text),
    charCount: text.length,
    tokenEstimate: estimateTokens(text),
    contentHash: createHash('sha256').update(text).digest('hex'),
    metadata,
  };
}

/**
 * Semantic chunking: pack heading/paragraph blocks up to `chunkSize` (never
 * exceeding `maxChunkSize`), carry paragraph-aligned `chunkOverlap` between
 * chunks, and merge a trailing chunk smaller than `minChunkSize` into its
 * neighbor. Empty input yields no chunks.
 */
export function chunkDocument(
  input: ChunkDocumentInput,
  options: ChunkOptions = {},
): GeneratedChunk[] {
  const chunkSize = Math.max(1, options.chunkSize ?? DEFAULT_CHUNK_SIZE);
  const overlap = Math.max(
    0,
    Math.min(options.chunkOverlap ?? DEFAULT_CHUNK_OVERLAP, chunkSize - 1),
  );
  const minSize = Math.max(0, options.minChunkSize ?? DEFAULT_CHUNK_MIN_SIZE);
  const maxSize = Math.max(chunkSize, options.maxChunkSize ?? DEFAULT_CHUNK_MAX_SIZE);

  const cleaned = cleanMarkdown(input.markdown);
  if (cleaned === '') return [];

  const blocks = toBlocks(cleaned, maxSize);
  if (blocks.length === 0) return [];

  // Pack blocks into chunk buffers.
  const buffers: { markdown: string; headings: string[] }[] = [];
  const commit = (buffer: ChunkBuffer): void => {
    if (buffer.blocks.length > 0) {
      buffers.push({ markdown: buffer.blocks.join('\n\n'), headings: buffer.headings });
    }
  };

  let current: ChunkBuffer | null = null;

  for (const block of blocks) {
    if (!current) {
      current = {
        blocks: [block.markdown],
        length: block.markdown.length,
        headings: block.headings,
      };
      continue;
    }
    const projected = current.length + 2 + block.markdown.length;
    if (projected <= chunkSize) {
      current.blocks.push(block.markdown);
      current.length = projected;
      if (block.headings.length > 0) current.headings = block.headings;
      continue;
    }

    // Carry a bounded, char-aligned overlap from the tail of the current chunk
    // — but drop it if it would push the next chunk past maxChunkSize.
    const previousMarkdown: string = current.blocks.join('\n\n');
    let overlapText: string = overlap > 0 ? previousMarkdown.slice(-overlap) : '';
    if (overlapText.length + 2 + block.markdown.length > maxSize) overlapText = '';
    commit(current);
    current =
      overlapText === ''
        ? { blocks: [block.markdown], length: block.markdown.length, headings: block.headings }
        : {
            blocks: [overlapText, block.markdown],
            length: overlapText.length + 2 + block.markdown.length,
            headings: block.headings,
          };
  }
  if (current) commit(current);

  // Merge a too-small trailing chunk into its predecessor.
  if (buffers.length >= 2) {
    const last = buffers[buffers.length - 1]!;
    const prev = buffers[buffers.length - 2]!;
    if (last.markdown.length < minSize && prev.markdown.length + last.markdown.length <= maxSize) {
      prev.markdown = `${prev.markdown}\n\n${last.markdown}`;
      buffers.pop();
    }
  }

  return buffers.map((buffer, index) => makeChunk(buffer.markdown, buffer.headings, index, input));
}
