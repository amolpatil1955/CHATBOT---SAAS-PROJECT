import { checkRateLimit, streamChat, type ChatTurnInput } from '@chatbot-pro/agent';
import { runAutomationsForEvent } from '@chatbot-pro/core/automation';
import { isStoreOverMessageLimit } from '@chatbot-pro/core/billing';
import { parseVisitorInfo } from '@chatbot-pro/core/conversations';
import { getWidgetByPublicKey } from '@chatbot-pro/core/widget';
import { incrementMetric } from '@chatbot-pro/shared/observability';

import { corsJson, preflight, withCors } from '@/lib/cors';
import { getClientIp } from '@/server/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(): Response {
  return preflight();
}

/** Public widget chat endpoint (SSE). Body: `{ key, message, conversationId?, visitorId? }`. */
export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return corsJson({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const source = (body ?? {}) as Record<string, unknown>;
  const key = typeof source.key === 'string' ? source.key : '';
  const message = source.message;
  if (!key) return corsJson({ error: 'Missing widget key.' }, { status: 400 });
  if (typeof message !== 'string' || message.trim() === '') {
    return corsJson({ error: 'A message is required.' }, { status: 400 });
  }

  const resolved = await getWidgetByPublicKey(key);
  if (!resolved) return corsJson({ error: 'Unknown widget key.' }, { status: 404 });
  if (!resolved.config.enabled)
    return corsJson({ error: 'This assistant is disabled.' }, { status: 403 });

  // Enforce the plan's monthly message limit for the customer-facing widget.
  if (await isStoreOverMessageLimit(resolved.storeId)) {
    return corsJson(
      { error: 'This assistant has reached its monthly message limit.' },
      { status: 402 },
    );
  }

  incrementMetric('widget_messages_total');
  const visitorId =
    typeof source.visitorId === 'string' ? source.visitorId.slice(0, 64) : undefined;
  const ip = getClientIp(request);

  // Two-tier limit: a per-IP cap that a spoofed/rotated `visitorId` cannot
  // bypass, plus a finer per-visitor limit. Anonymous visitors fall back to IP
  // rather than sharing one global `anon` bucket.
  const ipRate = checkRateLimit(`widget:ip:${key}:${ip}`, { limit: 60, windowMs: 60_000 });
  const rate = ipRate.allowed
    ? checkRateLimit(`widget:${key}:${visitorId ?? ip}`, { limit: 20, windowMs: 60_000 })
    : ipRate;
  if (!rate.allowed) {
    return corsJson(
      { error: 'Too many messages. Please wait a moment.' },
      {
        status: 429,
        headers: { 'retry-after': String(Math.max(1, Math.ceil(rate.retryAfterMs / 1000))) },
      },
    );
  }

  // Capture the visitor's browser/device/source/country for the inbox — only
  // matters for a brand-new conversation (the orchestrator ignores it otherwise).
  const visitor = parseVisitorInfo({
    userAgent: request.headers.get('user-agent'),
    referer: request.headers.get('referer') ?? request.headers.get('origin'),
    language: request.headers.get('accept-language'),
    country: request.headers.get('x-vercel-ip-country') ?? request.headers.get('cf-ipcountry'),
    ip,
  });

  const turn: ChatTurnInput = {
    message,
    storeId: resolved.storeId,
    developer: false,
    ...(typeof source.conversationId === 'string' ? { conversationId: source.conversationId } : {}),
    ...(resolved.config.model ? { model: resolved.config.model } : {}),
    ...(visitorId ? { visitorId } : {}),
    ...(source.conversationId ? {} : { visitor: visitor as Record<string, unknown> }),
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

      const isNewConversation = typeof source.conversationId !== 'string';
      let capturedConversationId =
        typeof source.conversationId === 'string' ? source.conversationId : '';
      try {
        for await (const update of streamChat({ ...turn, signal: upstream.signal })) {
          if (update.type === 'start') capturedConversationId = update.conversationId;
          send(update);
        }
      } catch (error) {
        send({ type: 'error', message: error instanceof Error ? error.message : 'Chat failed.' });
      } finally {
        clearInterval(heartbeat);
        request.signal.removeEventListener('abort', onAbort);
        // Run conversation automations against the message we just received. Fire
        // and forget — a rule never blocks or breaks the customer's chat.
        if (capturedConversationId) {
          const ctx = { conversationId: capturedConversationId, messageText: message };
          if (isNewConversation) {
            void runAutomationsForEvent(resolved.storeId, 'conversation.created', ctx).catch(
              () => {},
            );
          }
          void runAutomationsForEvent(resolved.storeId, 'message.received', ctx).catch(() => {});
        }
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
    headers: withCors({
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    }),
  });
}
