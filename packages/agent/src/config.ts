import {
  DEFAULT_CHAT_MAX_TOKENS,
  DEFAULT_CHAT_MODEL,
  DEFAULT_CHAT_TEMPERATURE,
  DEFAULT_CONFIDENCE_THRESHOLD,
  DEFAULT_CONTEXT_TOKENS,
  DEFAULT_MEMORY_TOKEN_BUDGET,
  DEFAULT_SIMILARITY_THRESHOLD,
  DEFAULT_TOP_K,
} from '@chatbot-pro/shared/constants';

/** A resolved agent configuration governing retrieval + generation for a turn. */
export interface AgentConfig {
  id: string;
  name: string;
  /** Persona / behavior instructions layered on top of the grounding rules. */
  systemPrompt: string;
  model: string;
  temperature: number;
  maxTokens: number;
  /** Retrieval knobs. */
  topK: number;
  rerank: boolean;
  similarityThreshold: number;
  contextTokens: number;
  /** Minimum top score required to attempt a grounded answer. */
  confidenceThreshold: number;
  /** Token budget for the short-term memory window. */
  memoryTokenBudget: number;
  /** Message shown when the answer can't be grounded (informational). */
  fallbackMessage: string;
}

const DEFAULT_AGENT_INSTRUCTIONS =
  'You are a knowledgeable, friendly support assistant for this business. Be concise, ' +
  'accurate, and helpful. Use a warm, professional tone.';

/** The built-in default agent configuration. */
export function defaultAgentConfig(): AgentConfig {
  return {
    id: 'default',
    name: 'Support Assistant',
    systemPrompt: DEFAULT_AGENT_INSTRUCTIONS,
    model: DEFAULT_CHAT_MODEL,
    temperature: DEFAULT_CHAT_TEMPERATURE,
    maxTokens: DEFAULT_CHAT_MAX_TOKENS,
    topK: DEFAULT_TOP_K,
    rerank: true,
    similarityThreshold: DEFAULT_SIMILARITY_THRESHOLD,
    contextTokens: DEFAULT_CONTEXT_TOKENS,
    confidenceThreshold: DEFAULT_CONFIDENCE_THRESHOLD,
    memoryTokenBudget: DEFAULT_MEMORY_TOKEN_BUDGET,
    fallbackMessage: "I'm sorry, but I couldn't find that information in the knowledge base.",
  };
}

/** Merge a partial override onto the default agent config. */
export function resolveAgentConfig(override?: Partial<AgentConfig>): AgentConfig {
  const base = defaultAgentConfig();
  if (!override) return base;
  return {
    ...base,
    ...Object.fromEntries(Object.entries(override).filter(([, value]) => value !== undefined)),
  } as AgentConfig;
}

/** Treat blank / obvious-placeholder keys as absent so we never call an API with a dummy key. */
function realKey(value: string | undefined): string | null {
  if (!value) return null;
  const v = value.trim();
  if (v === '' || /^(dummy|placeholder|changeme|your[-_])/i.test(v)) return null;
  return v;
}

/** Provider API keys resolved from the environment (server-side only). Groq is primary. */
export function resolveProviderKeys(): {
  groqApiKey: string | null;
  anthropicApiKey: string | null;
  openaiApiKey: string | null;
} {
  return {
    groqApiKey: realKey(process.env.GROQ_API_KEY),
    anthropicApiKey: realKey(process.env.ANTHROPIC_API_KEY),
    openaiApiKey: realKey(process.env.OPENAI_API_KEY),
  };
}
