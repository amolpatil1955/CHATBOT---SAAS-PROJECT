import { createHash } from 'node:crypto';

import { EMBEDDING_DIMENSIONS } from '@chatbot-pro/shared/constants';

import type { EmbeddingProvider } from '../types';

/**
 * Deterministic, offline embedding provider — produces a stable, L2-normalized
 * pseudo-vector from the text's hash. Not semantically meaningful; used as the
 * dev/test fallback so the full pipeline runs end-to-end without an API key.
 * (A real local-model provider is future work.)
 */
export class DeterministicEmbeddingProvider implements EmbeddingProvider {
  readonly name = 'deterministic';
  readonly dimensions: number;

  constructor(dimensions: number = EMBEDDING_DIMENSIONS) {
    this.dimensions = dimensions;
  }

  async embed(input: string[]): Promise<number[][]> {
    return input.map((text) => this.vectorFor(text));
  }

  private vectorFor(text: string): number[] {
    const seed = createHash('sha256').update(text).digest();
    // Linear-congruential PRNG seeded from the hash for reproducibility.
    let state = seed.readUInt32BE(0) || 1;
    const next = (): number => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 0xffffffff;
    };

    const vector = new Array<number>(this.dimensions);
    let norm = 0;
    for (let i = 0; i < this.dimensions; i += 1) {
      const value = next() * 2 - 1;
      vector[i] = value;
      norm += value * value;
    }
    const magnitude = Math.sqrt(norm) || 1;
    for (let i = 0; i < this.dimensions; i += 1) {
      vector[i] = vector[i]! / magnitude;
    }
    return vector;
  }
}
