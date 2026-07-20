import { createEmbeddingProvider } from '@chatbot-pro/ai';
import { EmbeddingService } from '@chatbot-pro/rag';
import { createLogger } from '@chatbot-pro/shared/logger';

/**
 * Resolve the embedding service. Uses OpenAI (`text-embedding-3-small`) when
 * `OPENAI_API_KEY` is set, otherwise the deterministic dev/test provider so the
 * pipeline runs end-to-end without a key. Cached across hot-reloads.
 */
function build(): EmbeddingService {
  const apiKey = process.env.OPENAI_API_KEY ?? null;
  const forced = process.env.EMBEDDING_PROVIDER;
  const provider = createEmbeddingProvider({
    apiKey,
    ...(forced === 'openai' || forced === 'deterministic' ? { provider: forced } : {}),
  });
  const logger = createLogger({ level: 'info', bindings: { service: 'embeddings' } });
  logger.info('Embedding provider ready', {
    provider: provider.name,
    dimensions: provider.dimensions,
  });
  return new EmbeddingService(provider, {
    logger,
    // Space out live API calls a little; the dev provider needs no throttling.
    minRequestIntervalMs: apiKey ? 200 : 0,
  });
}

const globalForEmbeddings = globalThis as unknown as { __embeddingService?: EmbeddingService };

export function getEmbeddingService(): EmbeddingService {
  if (!globalForEmbeddings.__embeddingService) {
    globalForEmbeddings.__embeddingService = build();
  }
  return globalForEmbeddings.__embeddingService;
}
