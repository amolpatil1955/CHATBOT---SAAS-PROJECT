import type { CostEstimate, TokenUsage } from './types';

/** Per-model token pricing in USD per million tokens. */
export interface ModelPricing {
  inputPerMTok: number;
  outputPerMTok: number;
}

/**
 * Published list prices (USD / 1M tokens). Kept as a static table so cost
 * estimation works offline; tune against the current price sheet before billing
 * merchants against these numbers.
 */
const PRICING: Record<string, ModelPricing> = {
  // Groq (primary) — published per-1M-token list prices.
  'llama-3.3-70b-versatile': { inputPerMTok: 0.59, outputPerMTok: 0.79 },
  'llama-3.1-8b-instant': { inputPerMTok: 0.05, outputPerMTok: 0.08 },
  'openai/gpt-oss-120b': { inputPerMTok: 0.15, outputPerMTok: 0.75 },
  // Anthropic
  'claude-opus-4-8': { inputPerMTok: 5, outputPerMTok: 25 },
  'claude-opus-4-7': { inputPerMTok: 5, outputPerMTok: 25 },
  'claude-opus-4-6': { inputPerMTok: 5, outputPerMTok: 25 },
  'claude-sonnet-5': { inputPerMTok: 3, outputPerMTok: 15 },
  'claude-sonnet-4-6': { inputPerMTok: 3, outputPerMTok: 15 },
  'claude-haiku-4-5': { inputPerMTok: 1, outputPerMTok: 5 },
  'claude-fable-5': { inputPerMTok: 10, outputPerMTok: 50 },
  // OpenAI
  'gpt-4o': { inputPerMTok: 2.5, outputPerMTok: 10 },
  'gpt-4o-mini': { inputPerMTok: 0.15, outputPerMTok: 0.6 },
  'gpt-4.1': { inputPerMTok: 2, outputPerMTok: 8 },
  'gpt-4.1-mini': { inputPerMTok: 0.4, outputPerMTok: 1.6 },
};

/** Fallback pricing for unknown models (mid-tier assumption). */
const DEFAULT_PRICING: ModelPricing = { inputPerMTok: 3, outputPerMTok: 15 };

/** The offline grounded provider costs nothing. */
const FREE_PRICING: ModelPricing = { inputPerMTok: 0, outputPerMTok: 0 };

export function getModelPricing(model: string): ModelPricing {
  if (model.startsWith('grounded')) return FREE_PRICING;
  return PRICING[model] ?? DEFAULT_PRICING;
}

/** Compute the USD cost of a generation from its token usage. */
export function estimateCostUsd(model: string, usage: TokenUsage): CostEstimate {
  const pricing = getModelPricing(model);
  const inputCostUsd = (usage.inputTokens / 1_000_000) * pricing.inputPerMTok;
  const outputCostUsd = (usage.outputTokens / 1_000_000) * pricing.outputPerMTok;
  return {
    inputCostUsd,
    outputCostUsd,
    totalCostUsd: inputCostUsd + outputCostUsd,
  };
}
