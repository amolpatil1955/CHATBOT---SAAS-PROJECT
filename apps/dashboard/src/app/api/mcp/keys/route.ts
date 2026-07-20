import { createApiKey, listApiKeys } from '@chatbot-pro/core/apikeys';

import { getClientIp, handleApiError, requirePermission } from '@/server/api';
import { enforceRateLimit } from '@/server/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** List the organization's API keys (metadata only). Requires `apikeys:manage`. */
export async function GET(): Promise<Response> {
  try {
    await requirePermission('apikeys:manage');
    const keys = await listApiKeys();
    return Response.json({ keys });
  } catch (error) {
    return handleApiError(error, { route: 'mcp/keys', op: 'list' });
  }
}

/** Create an API key. Returns the raw key once. Body: `{ name }`. Requires `apikeys:manage`. */
export async function POST(request: Request): Promise<Response> {
  try {
    await requirePermission('apikeys:manage');
    // Minting credentials is sensitive — throttle it per client.
    enforceRateLimit(`apikeys:create:${getClientIp(request)}`, { limit: 10, windowMs: 60_000 });

    let body: unknown = {};
    try {
      body = await request.json();
    } catch {
      /* default name */
    }
    const name =
      typeof (body as { name?: unknown })?.name === 'string'
        ? (body as { name: string }).name
        : 'MCP key';

    const key = await createApiKey({ name });
    return Response.json(key, { status: 201 });
  } catch (error) {
    return handleApiError(error, { route: 'mcp/keys', op: 'create' });
  }
}
