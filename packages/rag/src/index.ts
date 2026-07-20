/**
 * @chatbot-pro/rag — document processing + retrieval building blocks.
 *
 * Processing: clean markdown → semantic + overlap chunks → batched, cached
 * embeddings. Retrieval: swappable re-ranking providers + the token-bounded
 * context/citation builder. Vector storage + search live in @chatbot-pro/search.
 */
export * from './chunking';
export * from './embeddings';
export * from './rerank';
export * from './context';
export * from './pdf';
