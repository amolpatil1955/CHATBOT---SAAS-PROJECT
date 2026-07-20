/**
 * Vendor-agnostic contracts for the LLM layer. The rest of the platform depends
 * only on these interfaces, never on a concrete SDK, so providers (Anthropic,
 * OpenAI, an offline grounded fallback, …) are fully swappable.
 */

/** A single turn passed to a chat provider. System text is a separate field. */
export interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

/** Why generation stopped. */
export type ChatFinishReason = 'stop' | 'length' | 'refusal' | 'cancelled' | 'error';

/** A request to generate a chat completion. */
export interface ChatCompletionRequest {
  model: string;
  messages: ChatMessageInput[];
  system?: string;
  /** Honored only by providers that accept sampling params (see note in each provider). */
  temperature?: number;
  maxTokens?: number;
  stopSequences?: string[];
  /** Cancellation — aborts the underlying request/stream. */
  signal?: AbortSignal;
}

/** Token accounting for a single generation. */
export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
}

/** A non-streaming chat completion result. */
export interface ChatCompletionResult {
  content: string;
  model: string;
  finishReason: ChatFinishReason;
  usage: TokenUsage;
}

/** Incremental streaming events. `delta` carries a token chunk; `done` is emitted
 * exactly once at the end with the full text, final usage, and finish reason. */
export type ChatStreamEvent =
  | { type: 'delta'; text: string }
  | {
      type: 'done';
      content: string;
      model: string;
      finishReason: ChatFinishReason;
      usage: TokenUsage;
    };

/** Estimated USD cost for a generation. */
export interface CostEstimate {
  inputCostUsd: number;
  outputCostUsd: number;
  totalCostUsd: number;
}

/** Result of a provider health probe. */
export interface ProviderHealth {
  ok: boolean;
  provider: string;
  model: string;
  /** True when answers are generated locally (no live LLM). */
  offline: boolean;
  message?: string;
  latencyMs?: number;
}

/** Contract every chat provider implements. */
export interface ChatProvider {
  readonly name: string;
  readonly defaultModel: string;
  /** True when answers are produced without a live LLM (dev/offline fallback). */
  readonly offline: boolean;
  complete(request: ChatCompletionRequest): Promise<ChatCompletionResult>;
  stream(request: ChatCompletionRequest): AsyncIterable<ChatStreamEvent>;
  /** Pre-flight token estimate for budgeting (local, no network). */
  countTokens(request: Pick<ChatCompletionRequest, 'model' | 'system' | 'messages'>): number;
  estimateCost(model: string, usage: TokenUsage): CostEstimate;
  health(): Promise<ProviderHealth>;
}

/** Contract for embedding providers (used by RAG). */
export interface EmbeddingProvider {
  readonly name: string;
  readonly dimensions: number;
  embed(input: string[]): Promise<number[][]>;
}
