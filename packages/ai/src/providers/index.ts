/**
 * Chat provider registry. Concrete implementations (Anthropic, OpenAI, and an
 * offline grounded fallback) register here so callers select a provider by
 * capability via {@link createChatProvider}, never by SDK.
 */
export * from './anthropic';
export * from './openai';
export * from './grounded';
export * from './factory';
