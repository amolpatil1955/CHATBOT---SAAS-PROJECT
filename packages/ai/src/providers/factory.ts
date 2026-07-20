import { providerForModel } from '../models';

import { AnthropicChatProvider } from './anthropic';
import { GroundedFallbackChatProvider } from './grounded';
import { OpenAIChatProvider } from './openai';

import type { ChatProvider } from '../types';

/** Groq is OpenAI-API-compatible; we reuse the OpenAI provider against this base. */
const GROQ_BASE_URL = 'https://api.groq.com/openai/v1';

export interface ChatProviderConfig {
  /** Target model id — selects the provider family. */
  model: string;
  groqApiKey?: string | null;
  anthropicApiKey?: string | null;
  openaiApiKey?: string | null;
  groqBaseUrl?: string;
  anthropicBaseUrl?: string;
  openaiBaseUrl?: string;
}

/**
 * Build the chat provider for a model. Providers are chosen by the model id's
 * family and degrade gracefully: if the required API key is missing, the offline
 * grounded fallback is returned so the pipeline still runs (answers are composed
 * from retrieved context only). The rest of the platform depends only on the
 * {@link ChatProvider} interface — never a concrete SDK.
 */
export function createChatProvider(config: ChatProviderConfig): ChatProvider {
  const kind = providerForModel(config.model);

  if (kind === 'groq') {
    if (config.groqApiKey) {
      return new OpenAIChatProvider({
        apiKey: config.groqApiKey,
        defaultModel: config.model,
        baseUrl: config.groqBaseUrl ?? GROQ_BASE_URL,
        name: 'groq',
      });
    }
    return new GroundedFallbackChatProvider();
  }

  if (kind === 'openai') {
    if (config.openaiApiKey) {
      return new OpenAIChatProvider({
        apiKey: config.openaiApiKey,
        defaultModel: config.model,
        ...(config.openaiBaseUrl ? { baseUrl: config.openaiBaseUrl } : {}),
      });
    }
    return new GroundedFallbackChatProvider();
  }

  if (kind === 'anthropic') {
    if (config.anthropicApiKey) {
      return new AnthropicChatProvider({
        apiKey: config.anthropicApiKey,
        defaultModel: config.model,
        ...(config.anthropicBaseUrl ? { baseUrl: config.anthropicBaseUrl } : {}),
      });
    }
    return new GroundedFallbackChatProvider();
  }

  return new GroundedFallbackChatProvider();
}
