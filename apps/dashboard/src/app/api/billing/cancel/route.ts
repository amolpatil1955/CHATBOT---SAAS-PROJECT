import { cancelSubscription } from '@chatbot-pro/core/billing';

import { guard, handleApiError } from '@/server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Cancel the current subscription. Body: `{ immediate? }`. Requires `billing:manage`. */
export async function POST(request: Request): Promise<Response> {
  const denied = await guard('billing:manage', { route: 'billing/cancel' });
  if (denied) return denied;

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    /* empty body is fine */
  }
  const immediate = (body as { immediate?: unknown })?.immediate === true;

  try {
    await cancelSubscription(undefined, immediate);
    return Response.json({ ok: true });
  } catch (error) {
    return handleApiError(error, { route: 'billing/cancel' });
  }
}
