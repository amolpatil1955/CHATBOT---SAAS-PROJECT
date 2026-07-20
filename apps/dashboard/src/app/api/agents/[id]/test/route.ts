import { streamChat, type ChatTurnInput } from '@chatbot-pro/agent';
import { getAgentRuntimeConfig } from '@chatbot-pro/core/agents';

import { guard } from '@/server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Stream a real test turn for an agent using its own model, system prompt, and
 * temperature — answered from the live knowledge base. Requires `agents:manage`.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const denied = await guard('agents:manage', { route: 'agents/:id/test' });
  if (denied) return denied;

  const { id } = await params;
  const config = await getAgentRuntimeConfig(id);
  if (!config) return Response.json({ error: 'Agent not found.' }, { status: 404 });

  let message = '';
  let conversationId: string | undefined;
  try {
    const body = (await request.json()) as { message?: unknown; conversationId?: unknown };
    message = typeof body.message === 'string' ? body.message : '';
    conversationId = typeof body.conversationId === 'string' ? body.conversationId : undefined;
  } catch {
    /* empty */
  }
  if (!message.trim()) return Response.json({ error: 'A message is required.' }, { status: 400 });

  const turn: ChatTurnInput = {
    message,
    storeId: config.storeId,
    developer: true,
    model: config.model,
    agent: {
      ...(config.systemPrompt ? { systemPrompt: config.systemPrompt } : {}),
      temperature: config.temperature,
    },
    ...(conversationId ? { conversationId } : {}),
  };

  const upstream = new AbortController();
  const onAbort = (): void => upstream.abort();
  request.signal.addEventListener('abort', onAbort);
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (payload: unknown): void => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };
      try {
        for await (const update of streamChat({ ...turn, signal: upstream.signal })) {
          send(update);
        }
      } catch (error) {
        send({ type: 'error', message: error instanceof Error ? error.message : 'Test failed.' });
      } finally {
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
