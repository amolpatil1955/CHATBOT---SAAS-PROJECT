import type { AgentConfig } from './config';
import type { ChatFinishReason, CostEstimate } from '@chatbot-pro/ai';
import type { MessageRecord } from '@chatbot-pro/conversation';
import type { RetrievedChunk, SearchTimings } from '@chatbot-pro/core/retrieval';
import type { Citation } from '@chatbot-pro/rag';

/** Input for a single chat turn. */
export interface ChatTurnInput {
  message: string;
  storeId?: string;
  conversationId?: string;
  /** Override the model for this turn (else the agent's model). */
  model?: string;
  agent?: Partial<AgentConfig>;
  visitorId?: string;
  /** Captured visitor info (browser/os/device/source/country) stored on a new conversation. */
  visitor?: Record<string, unknown>;
  signal?: AbortSignal;
  /** Include heavy developer diagnostics (retrieved chunks + full prompt). */
  developer?: boolean;
}

/** Retrieval-side diagnostics for a turn (Developer Mode). */
export interface RetrievalDiagnostics {
  results: RetrievedChunk[];
  citations: Citation[];
  contextTokens: number;
  reranked: boolean;
  rerankProvider: string;
  cached: boolean;
  topScore: number;
  confident: boolean;
  timings: SearchTimings;
}

/** Full per-turn diagnostics surfaced by Developer Mode. */
export interface ChatDiagnostics {
  provider: string;
  model: string;
  offline: boolean;
  finishReason: ChatFinishReason;
  promptVersion: string;
  promptHash: string;
  /** Only populated when `developer` is set on the input. */
  systemPrompt: string | null;
  retrieval: RetrievalDiagnostics;
  tokens: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    contextTokens: number;
    historyTokens: number;
  };
  cost: CostEstimate;
  timeline: {
    retrievalMs: number;
    firstTokenMs: number;
    generationMs: number;
    totalMs: number;
  };
  safety: { flagged: boolean; reasons: string[] };
}

/** Incremental orchestration events emitted while a turn runs. */
export type ChatStreamUpdate =
  | { type: 'start'; conversationId: string; userMessageId: string }
  | {
      type: 'retrieval';
      citations: Citation[];
      contextTokens: number;
      confident: boolean;
      results?: RetrievedChunk[];
    }
  | { type: 'token'; text: string }
  | { type: 'done'; message: MessageRecord; diagnostics: ChatDiagnostics }
  | { type: 'error'; message: string; code?: string };

/** Result of a completed (non-streaming) chat turn. */
export interface ChatResult {
  conversationId: string;
  userMessageId: string;
  message: MessageRecord;
  diagnostics: ChatDiagnostics;
}
