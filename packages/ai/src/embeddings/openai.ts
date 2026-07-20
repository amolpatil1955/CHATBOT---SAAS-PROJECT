import { DEFAULT_EMBEDDING_MODEL, EMBEDDING_DIMENSIONS } from '@chatbot-pro/shared/constants';

import type { EmbeddingProvider } from '../types';

export interface OpenAIEmbeddingConfig {
  apiKey: string;
  /** Defaults to `text-embedding-3-small`. */
  model?: string;
  /** Defaults to 1536 (must match the pgvector column). */
  dimensions?: number;
  baseUrl?: string;
  timeoutMs?: number;
}

interface OpenAIEmbeddingResponse {
  data: { index: number; embedding: number[] }[];
}

/**
 * OpenAI embeddings via the REST API (no SDK). One request per `embed` call —
 * batching, retries, and rate limiting are the embedding service's job. The
 * default model is `text-embedding-3-small` (1536 dims).
 */
export class OpenAIEmbeddingProvider implements EmbeddingProvider {
  readonly name = 'openai';
  readonly dimensions: number;

  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(config: OpenAIEmbeddingConfig) {
    this.apiKey = config.apiKey;
    this.model = config.model ?? DEFAULT_EMBEDDING_MODEL;
    this.dimensions = config.dimensions ?? EMBEDDING_DIMENSIONS;
    this.baseUrl = (config.baseUrl ?? 'https://api.openai.com/v1').replace(/\/$/, '');
    this.timeoutMs = config.timeoutMs ?? 30_000;
  }

  async embed(input: string[]): Promise<number[][]> {
    if (input.length === 0) return [];

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await fetch(`${this.baseUrl}/embeddings`, {
        method: 'POST',
        signal: controller.signal,
        headers: {
          authorization: `Bearer ${this.apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          input,
          dimensions: this.dimensions,
          encoding_format: 'float',
        }),
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        throw new Error(`OpenAI embeddings error ${response.status}: ${detail.slice(0, 200)}`);
      }

      const json = (await response.json()) as OpenAIEmbeddingResponse;
      return [...json.data].sort((a, b) => a.index - b.index).map((row) => row.embedding);
    } finally {
      clearTimeout(timer);
    }
  }
}
