/**
 * @chatbot-pro/agent — AI chat orchestration.
 *
 * Ties the platform together into a grounded, streaming answer pipeline:
 * conversation memory → hybrid retrieval → versioned prompt building →
 * provider streaming (with safety, rate limiting, and a circuit breaker) →
 * persistence with full provenance → analytics. Apps call `streamChat`/`chat`;
 * they never touch the provider, retriever, or prompt internals directly.
 */
export { streamChat, chat } from './orchestrator';
export * from './types';
export * from './config';
export * from './prompt-builder';
export * from './safety';
export * from './rate-limit';
export * from './circuit-breaker';
export * from './analytics';
