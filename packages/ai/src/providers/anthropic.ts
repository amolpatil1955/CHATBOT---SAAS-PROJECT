import Anthropic from '@anthropic-ai/sdk';
import { DEFAULT_CHAT_MAX_TOKENS } from '@chatbot-pro/shared/constants';

import { acceptsSamplingParams } from '../models';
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

export interface AnthropicProviderConfig {
  apiKey: string;
  defaultModel: string;
  baseUrl?: string;
  maxRetries?: number;
}

/** Map the Messages API stop reason onto our finish-reason enum. */
function mapStopReason(reason: string | null | undefined): ChatFinishReason {
  switch (reason) {
    case 'max_tokens':
      return 'length';
    case 'refusal':
      return 'refusal';
    default:
      return 'stop';
  }
}

/**
 * Claude chat provider — wraps `@anthropic-ai/sdk` (Messages API). Supports
 * non-streaming completion, incremental streaming with cancellation, local token
 * counting, cost estimation, and a health probe.
 *
 * Note: current Claude models reject `temperature`/`top_p` (HTTP 400), so
 * sampling params are dropped here — behavior is steered via the system prompt.
 */
export class AnthropicChatProvider implements ChatProvider {
  readonly name = 'anthropic';
  readonly offline = false;
  readonly defaultModel: string;

  private readonly client: Anthropic;

  constructor(config: AnthropicProviderConfig) {
    this.client = new Anthropic({
      apiKey: config.apiKey,
      maxRetries: config.maxRetries ?? 2,
      ...(config.baseUrl ? { baseURL: config.baseUrl } : {}),
    });
    this.defaultModel = config.defaultModel;
  }

  private buildBody(request: ChatCompletionRequest): Anthropic.MessageCreateParamsNonStreaming {
    return {
      model: request.model,
      max_tokens: request.maxTokens ?? DEFAULT_CHAT_MAX_TOKENS,
      messages: request.messages.map((message) => ({
        role: message.role,
        content: message.content,
      })),
      ...(request.system ? { system: request.system } : {}),
      ...(request.stopSequences && request.stopSequences.length > 0
        ? { stop_sequences: request.stopSequences }
        : {}),
      ...(request.temperature !== undefined && acceptsSamplingParams(request.model)
        ? { temperature: request.temperature }
        : {}),
    };
  }

  async complete(request: ChatCompletionRequest): Promise<ChatCompletionResult> {
    const message = await this.client.messages.create(this.buildBody(request), {
      ...(request.signal ? { signal: request.signal } : {}),
    });

    const content = message.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('');

    return {
      content,
      model: message.model,
      finishReason: mapStopReason(message.stop_reason),
      usage: {
        inputTokens: message.usage.input_tokens,
        outputTokens: message.usage.output_tokens,
      },
    };
  }

  async *stream(request: ChatCompletionRequest): AsyncIterable<ChatStreamEvent> {
    const stream = this.client.messages.stream(this.buildBody(request), {
      ...(request.signal ? { signal: request.signal } : {}),
    });

    let content = '';
    let finishReason: ChatFinishReason = 'stop';
    const usage: TokenUsage = { inputTokens: 0, outputTokens: 0 };

    try {
      for await (const event of stream) {
        if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
          content += event.delta.text;
          yield { type: 'delta', text: event.delta.text };
        } else if (event.type === 'message_start') {
          usage.inputTokens = event.message.usage.input_tokens;
          usage.outputTokens = event.message.usage.output_tokens;
        } else if (event.type === 'message_delta') {
          usage.outputTokens = event.usage.output_tokens;
          finishReason = mapStopReason(event.delta.stop_reason);
        }
      }
    } catch (error) {
      if (request.signal?.aborted) {
        finishReason = 'cancelled';
      } else {
        throw error;
      }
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
      await this.client.messages.create({
        model: this.defaultModel,
        max_tokens: 1,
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
