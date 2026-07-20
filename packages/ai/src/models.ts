/** Provider families the platform can talk to. */
export type ChatProviderKind = 'groq' | 'anthropic' | 'openai' | 'grounded';

/** A user-selectable chat model surfaced in the dashboard. */
export interface ChatModelInfo {
  id: string;
  label: string;
  provider: ChatProviderKind;
  /** Context window in tokens (informational). */
  contextWindow: number;
  /** Short positioning note for the model picker. */
  description: string;
}

/**
 * Catalog of models the Playground offers. Groq (Llama) is the primary, default
 * family and requires only `GROQ_API_KEY`. Anthropic/OpenAI models remain
 * available when their key is set, so the provider architecture stays modular.
 * Keep this in sync with the pricing table in `pricing.ts`.
 */
export const CHAT_MODELS: ChatModelInfo[] = [
  {
    id: 'llama-3.3-70b-versatile',
    label: 'Llama 3.3 70B (Groq)',
    provider: 'groq',
    contextWindow: 128_000,
    description: 'Balanced speed and intelligence on Groq — the default.',
  },
  {
    id: 'llama-3.1-8b-instant',
    label: 'Llama 3.1 8B Instant (Groq)',
    provider: 'groq',
    contextWindow: 128_000,
    description: 'Fastest and most cost-effective on Groq.',
  },
  {
    id: 'openai/gpt-oss-120b',
    label: 'GPT-OSS 120B (Groq)',
    provider: 'groq',
    contextWindow: 128_000,
    description: 'Large open-weight model served on Groq.',
  },
  {
    id: 'claude-sonnet-5',
    label: 'Claude Sonnet 5',
    provider: 'anthropic',
    contextWindow: 1_000_000,
    description: 'Balanced Claude model (requires ANTHROPIC_API_KEY).',
  },
  {
    id: 'gpt-4o',
    label: 'GPT-4o',
    provider: 'openai',
    contextWindow: 128_000,
    description: 'OpenAI general-purpose (requires OPENAI_API_KEY).',
  },
];

/**
 * Provider family that owns a given model id. The catalog is the source of
 * truth; unknown ids fall through heuristics and default to Groq (the primary).
 */
export function providerForModel(model: string): ChatProviderKind {
  const known = CHAT_MODELS.find((m) => m.id === model);
  if (known) return known.provider;
  if (model.startsWith('claude')) return 'anthropic';
  if (model.startsWith('gpt-4') || model.startsWith('o1') || model.startsWith('o3'))
    return 'openai';
  if (model.startsWith('grounded')) return 'grounded';
  return 'groq';
}

/**
 * Whether a model accepts `temperature`/`top_p`. Current Claude models reject
 * them (400); Groq (OpenAI-compatible) and OpenAI accept them.
 */
export function acceptsSamplingParams(model: string): boolean {
  const kind = providerForModel(model);
  return kind === 'openai' || kind === 'groq';
}

// ── Grounded-answer contract ────────────────────────────────────────────────
// The prompt builder wraps the retrieved knowledge between these markers inside
// the system prompt. The offline grounded provider reads them back to compose an
// extractive, cited answer without a live LLM. Live providers ignore the markers.

export const CONTEXT_BLOCK_OPEN = '<<<KNOWLEDGE_BASE';
export const CONTEXT_BLOCK_CLOSE = 'KNOWLEDGE_BASE>>>';

/** Response used when retrieval confidence is too low to answer. */
export const GROUNDED_NO_ANSWER =
  "I'm sorry, but I couldn't find that information in the knowledge base. " +
  'Try rephrasing your question, or contact support for help.';
