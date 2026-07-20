import { revokeApiKey } from '@chatbot-pro/core/apikeys';

import { guard, handleApiError } from '@/server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** Revoke an API key. Requires `apikeys:manage`. */
export async function DELETE(_request: Request, { params }: Ctx): Promise<Response> {
  const denied = await guard('apikeys:manage', { route: 'mcp/keys/:id' });
  if (denied) return denied;

  const { id } = await params;
  try {
    const ok = await revokeApiKey(id);
    if (!ok) return Response.json({ error: 'Key not found.' }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) {
    return handleApiError(error, { route: 'mcp/keys/:id', op: 'revoke' });
  }
}
