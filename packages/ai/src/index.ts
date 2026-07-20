/**
 * @chatbot-pro/ai — LLM provider layer.
 *
 * Wraps chat + embedding providers behind stable, vendor-agnostic interfaces so
 * the rest of the platform never depends on a specific SDK. Claude is the
 * primary chat provider; OpenAI is supported; an offline grounded fallback keeps
 * the full pipeline runnable without API keys. Includes token estimation, model
 * pricing/cost estimation, and the model catalog.
 */
export * from './types';
export * from './models';
export * from './pricing';
export * from './tokens';
export * from './providers';
export * from './embeddings';
export * from './prompts';
