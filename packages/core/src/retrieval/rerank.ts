import { createRerankProvider } from '@chatbot-pro/rag';

import type { RerankProvider } from '@chatbot-pro/rag';

/** Resolve the re-ranking provider from env (Cohere/Jina keys, optional
 * RERANK_PROVIDER override). Falls back to the no-op reranker. Cached. */
function build(): RerankProvider {
  const forced = process.env.RERANK_PROVIDER;
  return createRerankProvider({
    cohereApiKey: process.env.COHERE_API_KEY ?? null,
    jinaApiKey: process.env.JINA_API_KEY ?? null,
    ...(forced === 'cohere' || forced === 'jina' ? { provider: forced } : {}),
  });
}

const globalForRerank = globalThis as unknown as { __rerankProvider?: RerankProvider };

export function getRerankProvider(): RerankProvider {
  if (!globalForRerank.__rerankProvider) {
    globalForRerank.__rerankProvider = build();
  }
  return globalForRerank.__rerankProvider;
}
