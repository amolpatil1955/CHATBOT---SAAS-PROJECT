import { checkRateLimit } from '@chatbot-pro/agent';
import { authenticateApiKey } from '@chatbot-pro/core/apikeys';
import { handleMcpRequest, type JsonRpcRequest, type JsonRpcResponse } from '@chatbot-pro/mcp';
import { incrementMetric } from '@chatbot-pro/shared/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CORS: Record<string, string> = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'POST, OPTIONS',
  'access-control-allow-headers':
    'authorization, content-type, mcp-session-id, mcp-protocol-version',
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'content-type': 'application/json; charset=utf-8' },
  });
}

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: CORS });
}

/**
 * MCP Streamable-HTTP endpoint. Authenticated with a `Bearer cbp_sk_…` API key
 * scoping the request to a store. Accepts a JSON-RPC request (or batch) and
 * responds with `application/json` — or `text/event-stream` when the client
 * asks for it. Notifications get a 202 with no body.
 */
export async function POST(request: Request): Promise<Response> {
  const auth = request.headers.get('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const scope = token ? await authenticateApiKey(token) : null;
  if (!scope || !scope.storeId) {
    return json(401, {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32001, message: 'Unauthorized' },
    });
  }

  const rate = checkRateLimit(`mcp:${scope.keyId}`, { limit: 120, windowMs: 60_000 });
  if (!rate.allowed) {
    return json(429, {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32002, message: 'Rate limit exceeded' },
    });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json(400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
  }

  incrementMetric('mcp_requests_total');
  const ctx = { storeId: scope.storeId, scopes: scope.scopes };
  const isBatch = Array.isArray(body);
  const requests = (isBatch ? body : [body]) as JsonRpcRequest[];

  const responses: JsonRpcResponse[] = [];
  for (const rpc of requests) {
    const response = await handleMcpRequest(rpc, ctx);
    if (response) responses.push(response);
  }

  if (responses.length === 0) {
    return new Response(null, { status: 202, headers: CORS });
  }

  const payload = isBatch ? responses : responses[0];

  if ((request.headers.get('accept') ?? '').includes('text/event-stream')) {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(`event: message\ndata: ${JSON.stringify(payload)}\n\n`));
        controller.close();
      },
    });
    return new Response(stream, {
      headers: {
        ...CORS,
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-cache, no-transform',
      },
    });
  }

  return new Response(JSON.stringify(payload), {
    headers: { ...CORS, 'content-type': 'application/json; charset=utf-8' },
  });
}
