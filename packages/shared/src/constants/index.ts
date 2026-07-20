/**
 * Application-wide constants. Keep environment-specific values in env vars;
 * this file holds only stable, non-secret defaults.
 */

export const APP_NAME = 'ChatBot Pro AI' as const;
export const APP_SLUG = 'chatbot-pro' as const;
export const APP_VERSION = '1.0.0' as const;

/** Default AI model identifiers (see @chatbot-pro/ai for the provider layer). */
export const DEFAULT_CHAT_MODEL = 'llama-3.3-70b-versatile' as const;
export const DEFAULT_EMBEDDING_MODEL = 'text-embedding-3-small' as const;
/** Vector dimensionality of DEFAULT_EMBEDDING_MODEL — must match the pgvector column. */
export const EMBEDDING_DIMENSIONS = 1_536 as const;
/** Max inputs per embedding API request (provider batch limit). */
export const DEFAULT_EMBEDDING_BATCH_SIZE = 96 as const;

/** RAG chunking defaults — sizes are measured in characters. */
export const DEFAULT_CHUNK_SIZE = 1_000 as const;
export const DEFAULT_CHUNK_OVERLAP = 200 as const;
export const DEFAULT_CHUNK_MIN_SIZE = 120 as const;
export const DEFAULT_CHUNK_MAX_SIZE = 2_000 as const;

/** Retrieval defaults. */
export const DEFAULT_TOP_K = 5 as const;
/** Candidates fetched per search arm before fusion + re-ranking. */
export const DEFAULT_CANDIDATE_K = 20 as const;
/** Minimum cosine similarity for a vector hit (0..1). */
export const DEFAULT_SIMILARITY_THRESHOLD = 0.2 as const;
/** Hybrid fusion weights (vector vs. keyword). */
export const DEFAULT_VECTOR_WEIGHT = 0.6 as const;
export const DEFAULT_KEYWORD_WEIGHT = 0.4 as const;
/** Token budget for the assembled context. */
export const DEFAULT_CONTEXT_TOKENS = 2_000 as const;
/** Documents sent to the re-ranker. */
export const DEFAULT_RERANK_TOP_N = 10 as const;

/** Chat / answer-generation defaults (see @chatbot-pro/ai and /agent). */
export const DEFAULT_CHAT_MAX_TOKENS = 1_024 as const;
/** Sampling temperature for answer generation (honored only by providers that
 * accept sampling params; current Claude models ignore it). */
export const DEFAULT_CHAT_TEMPERATURE = 0.3 as const;
/** Minimum top retrieval score required to attempt a grounded answer. Below
 * this the assistant responds that the information could not be found. */
export const DEFAULT_CONFIDENCE_THRESHOLD = 0.12 as const;

/** Conversation memory defaults. */
/** Token budget for the rolling history window sent to the model. */
export const DEFAULT_MEMORY_TOKEN_BUDGET = 3_000 as const;
/** Hard cap on prior turns kept in the window before trimming. */
export const DEFAULT_MEMORY_MESSAGE_LIMIT = 20 as const;
/** Number of stored messages after which older turns are summarized. */
export const DEFAULT_SUMMARY_TRIGGER = 16 as const;

/** Per-plan usage limits (see @chatbot-pro/core/billing for pricing + features). */
export const PLAN_LIMITS = {
  free: { messagesPerMonth: 100, documents: 25, seats: 1 },
  starter: { messagesPerMonth: 2_000, documents: 500, seats: 3 },
  pro: { messagesPerMonth: 10_000, documents: 2_500, seats: 10 },
  business: { messagesPerMonth: 50_000, documents: 10_000, seats: 25 },
  enterprise: {
    messagesPerMonth: Number.POSITIVE_INFINITY,
    documents: Number.POSITIVE_INFINITY,
    seats: Number.POSITIVE_INFINITY,
  },
} as const;

/** Queue names for background jobs (see @chatbot-pro/rag). */
export const QUEUE_NAMES = {
  embed: 'embed',
  webhook: 'webhook',
} as const;
