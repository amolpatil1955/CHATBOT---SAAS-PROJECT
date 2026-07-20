/**
 * Re-ranking: a swappable provider abstraction (Cohere, Jina, …) with a no-op
 * fallback so retrieval degrades gracefully to the fused hybrid order.
 */
export * from './provider';
