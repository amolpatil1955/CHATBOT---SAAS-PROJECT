import { DEFAULT_CHAT_MAX_TOKENS } from '@chatbot-pro/shared/constants';

import { estimateCostUsd } from '../pricing';
import { estimateRequestTokens } from '../tokens';

import type {
  ChatCompletionRequest,
  ChatCompletionResult,
  ChatFinishReason,
  ChatProvider,
  ChatStreamEvent,
  CostEstimate,
  ProviderHealth,
  TokenUsage,
} from '../types';

export interface OpenAIProviderConfig {
  apiKey: string;
  defaultModel: string;
  baseUrl?: string;
  timeoutMs?: number;
  /** Reported provider name (e.g. 'groq' when pointed at the Groq endpoint). */
  name?: string;
}

interface OpenAIChatResponse {
  choices: { message: { content: string | null }; finish_reason: string | null }[];
  usage?: { prompt_tokens: number; completion_tokens: number };
}

interface OpenAIStreamChunk {
  choices: { delta: { content?: string }; finish_reason: string | null }[];
  usage?: { prompt_tokens: number; completion_tokens: number };
}

function mapFinishReason(reason: string | null | undefined): ChatFinishReason {
  switch (reason) {
    case 'length':
      return 'length';
    case 'content_filter':
      return 'refusal';
    default:
      return 'stop';
  }
}

/**
 * OpenAI chat provider via the REST Chat Completions API (no SDK — mirrors the
 * embeddings provider). Supports streaming (SSE), cancellation, cost estimation,
 * and a health probe. OpenAI honors `temperature`.
 */
export class OpenAIChatProvider implements ChatProvider {
  readonly name: string;
  readonly offline = false;
  readonly defaultModel: string;

  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(config: OpenAIProviderConfig) {
    this.name = config.name ?? 'openai';
    this.apiKey = config.apiKey;
    this.defaultModel = config.defaultModel;
    this.baseUrl = (config.baseUrl ?? 'https://api.openai.com/v1').replace(/\/$/, '');
    this.timeoutMs = config.timeoutMs ?? 60_000;
  }

  private buildMessages(request: ChatCompletionRequest): { role: string; content: string }[] {
    const messages: { role: string; content: string }[] = [];
    if (request.system) messages.push({ role: 'system', content: request.system });
    for (const message of request.messages)
      messages.push({ role: message.role, content: message.content });
    return messages;
  }

  private buildBody(request: ChatCompletionRequest, stream: boolean): Record<string, unknown> {
    return {
      model: request.model,
      messages: this.buildMessages(request),
      max_tokens: request.maxTokens ?? DEFAULT_CHAT_MAX_TOKENS,
      ...(request.temperature !== undefined ? { temperature: request.temperature } : {}),
      ...(request.stopSequences && request.stopSequences.length > 0
        ? { stop: request.stopSequences }
        : {}),
      ...(stream ? { stream: true, stream_options: { include_usage: true } } : {}),
    };
  }

  /** Combine an external abort signal with a timeout into one signal. */
  private makeSignal(external?: AbortSignal): { signal: AbortSignal; clear: () => void } {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onAbort = (): void => controller.abort();
    if (external) {
      if (external.aborted) controller.abort();
      else external.addEventListener('abort', onAbort, { once: true });
    }
    return {
      signal: controller.signal,
      clear: () => {
        clearTimeout(timer);
        external?.removeEventListener('abort', onAbort);
      },
    };
  }

  async complete(request: ChatCompletionRequest): Promise<ChatCompletionResult> {
    const { signal, clear } = this.makeSignal(request.signal);
    try {
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        signal,
        headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify(this.buildBody(request, false)),
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => '');
        throw new Error(`OpenAI chat error ${response.status}: ${detail.slice(0, 200)}`);
      }
      const json = (await response.json()) as OpenAIChatResponse;
      const choice = json.choices[0];
      return {
        content: choice?.message.content ?? '',
        model: request.model,
        finishReason: mapFinishReason(choice?.finish_reason),
        usage: {
          inputTokens: json.usage?.prompt_tokens ?? 0,
          outputTokens: json.usage?.completion_tokens ?? 0,
        },
      };
    } finally {
      clear();
    }
  }

  async *stream(request: ChatCompletionRequest): AsyncIterable<ChatStreamEvent> {
    const { signal, clear } = this.makeSignal(request.signal);
    let content = '';
    let finishReason: ChatFinishReason = 'stop';
    const usage: TokenUsage = { inputTokens: 0, outputTokens: 0 };

    try {
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        signal,
        headers: { authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
        body: JSON.stringify(this.buildBody(request, true)),
      });
      if (!response.ok || !response.body) {
        const detail = await response.text().catch(() => '');
        throw new Error(`OpenAI chat error ${response.status}: ${detail.slice(0, 200)}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let boundary = buffer.indexOf('\n');
          while (boundary !== -1) {
            const line = buffer.slice(0, boundary).trim();
            buffer = buffer.slice(boundary + 1);
            boundary = buffer.indexOf('\n');

            if (!line.startsWith('data:')) continue;
            const data = line.slice(5).trim();
            if (data === '[DONE]') continue;

            const chunk = JSON.parse(data) as OpenAIStreamChunk;
            if (chunk.usage) {
              usage.inputTokens = chunk.usage.prompt_tokens;
              usage.outputTokens = chunk.usage.completion_tokens;
            }
            const choice = chunk.choices[0];
            if (choice?.delta.content) {
              content += choice.delta.content;
              yield { type: 'delta', text: choice.delta.content };
            }
            if (choice?.finish_reason) finishReason = mapFinishReason(choice.finish_reason);
          }
        }
      } catch (error) {
        if (request.signal?.aborted) finishReason = 'cancelled';
        else throw error;
      }
    } finally {
      clear();
    }

    yield { type: 'done', content, model: request.model, finishReason, usage };
  }

  countTokens(request: Pick<ChatCompletionRequest, 'system' | 'messages'>): number {
    return estimateRequestTokens(request);
  }

  estimateCost(model: string, usage: TokenUsage): CostEstimate {
    return estimateCostUsd(model, usage);
  }

  async health(): Promise<ProviderHealth> {
    const start = Date.now();
    try {
      await this.complete({
        model: this.defaultModel,
        maxTokens: 1,
        messages: [{ role: 'user', content: 'ping' }],
      });
      return {
        ok: true,
        provider: this.name,
        model: this.defaultModel,
        offline: false,
        latencyMs: Date.now() - start,
      };
    } catch (error) {
      return {
        ok: false,
        provider: this.name,
        model: this.defaultModel,
        offline: false,
        latencyMs: Date.now() - start,
        message: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }
}
