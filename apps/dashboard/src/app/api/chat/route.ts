import {
  checkRateLimit,
  streamChat,
  type AgentConfig,
  type ChatTurnInput,
} from '@chatbot-pro/agent';
import { CHAT_MODELS } from '@chatbot-pro/ai';
import { incrementMetric } from '@chatbot-pro/shared/observability';

import { getClientIp } from '@/server/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const VALID_MODELS = new Set(CHAT_MODELS.map((model) => model.id));

function clamp(value: unknown, min: number, max: number): number | undefined {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(min, Math.min(max, value))
    : undefined;
}

/** Whitelist the client-supplied agent overrides. */
function toAgentOverride(raw: unknown): Partial<AgentConfig> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const source = raw as Record<string, unknown>;
  const override: Partial<AgentConfig> = {};

  if (typeof source.name === 'string') override.name = source.name.slice(0, 80);
  if (typeof source.systemPrompt === 'string')
    override.systemPrompt = source.systemPrompt.slice(0, 4_000);
  const temperature = clamp(source.temperature, 0, 1);
  if (temperature !== undefined) override.temperature = temperature;
  const maxTokens = clamp(source.maxTokens, 128, 4_096);
  if (maxTokens !== undefined) override.maxTokens = Math.trunc(maxTokens);
  const topK = clamp(source.topK, 1, 20);
  if (topK !== undefined) override.topK = Math.trunc(topK);
  const contextTokens = clamp(source.contextTokens, 200, 8_000);
  if (contextTokens !== undefined) override.contextTokens = Math.trunc(contextTokens);
  const similarityThreshold = clamp(source.similarityThreshold, 0, 1);
  if (similarityThreshold !== undefined) override.similarityThreshold = similarityThreshold;
  const confidenceThreshold = clamp(source.confidenceThreshold, 0, 1);
  if (confidenceThreshold !== undefined) override.confidenceThreshold = confidenceThreshold;
  if (typeof source.rerank === 'boolean') override.rerank = source.rerank;

  return Object.keys(override).length > 0 ? override : undefined;
}

/** Stream a grounded chat answer over Server-Sent Events. Body: `{ message, conversationId?, model?, developer?, agent? }`. */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const source = (body ?? {}) as Record<string, unknown>;
  const message = source.message;
  if (typeof message !== 'string' || message.trim() === '') {
    return Response.json({ error: 'A message is required.' }, { status: 400 });
  }

  // Key by client IP so one caller can't throttle everyone (a global bucket did).
  const rate = checkRateLimit(`playground:chat:${getClientIp(request)}`, {
    limit: 30,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    return Response.json(
      { error: 'Too many requests. Please slow down.' },
      { status: 429, headers: { 'retry-after': String(Math.ceil(rate.retryAfterMs / 1000)) } },
    );
  }

  incrementMetric('chat_messages_total');
  const agent = toAgentOverride(source.agent);
  const turn: ChatTurnInput = {
    message,
    ...(typeof source.conversationId === 'string' ? { conversationId: source.conversationId } : {}),
    ...(typeof source.model === 'string' && VALID_MODELS.has(source.model)
      ? { model: source.model }
      : {}),
    developer: source.developer === true,
    ...(agent ? { agent } : {}),
  };

  const upstream = new AbortController();
  const onAbort = (): void => upstream.abort();
  request.signal.addEventListener('abort', onAbort);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(': hb\n\n'));
        } catch {
          clearInterval(heartbeat);
        }
      }, 15_000);

      const send = (payload: unknown): void => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };

      try {
        for await (const update of streamChat({ ...turn, signal: upstream.signal })) {
          send(update);
        }
      } catch (error) {
        send({ type: 'error', message: error instanceof Error ? error.message : 'Chat failed.' });
      } finally {
        clearInterval(heartbeat);
        request.signal.removeEventListener('abort', onAbort);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
    cancel() {
      upstream.abort();
    },
  });

  return new Response(stream, {
    headers: {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    },
  });
}
