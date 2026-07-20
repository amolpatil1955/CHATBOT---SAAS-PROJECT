import { DeterministicEmbeddingProvider } from './deterministic';
import { OpenAIEmbeddingProvider } from './openai';

import type { EmbeddingProvider } from '../types';

export * from './openai';
export * from './deterministic';

export type EmbeddingProviderKind = 'openai' | 'deterministic';

export interface EmbeddingProviderConfig {
  /** Force a provider. Defaults to `openai` when an API key is present, else
   * the deterministic dev/test provider. */
  provider?: EmbeddingProviderKind;
  apiKey?: string | null;
  model?: string;
  dimensions?: number;
}

/**
 * Build the configured {@link EmbeddingProvider}. Providers are swappable — the
 * pipeline only depends on the interface, never a specific vendor.
 */
export function createEmbeddingProvider(config: EmbeddingProviderConfig = {}): EmbeddingProvider {
  const kind: EmbeddingProviderKind =
    config.provider ?? (config.apiKey ? 'openai' : 'deterministic');

  if (kind === 'openai') {
    if (!config.apiKey) {
      throw new Error('The OpenAI embedding provider requires an API key.');
    }
    return new OpenAIEmbeddingProvider({
      apiKey: config.apiKey,
      ...(config.model !== undefined ? { model: config.model } : {}),
      ...(config.dimensions !== undefined ? { dimensions: config.dimensions } : {}),
    });
  }

  return new DeterministicEmbeddingProvider(config.dimensions);
}
