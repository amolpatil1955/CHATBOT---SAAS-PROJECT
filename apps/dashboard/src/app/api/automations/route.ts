import { createAutomation, listAutomations } from '@chatbot-pro/core/automation';

import { guard, handleApiError } from '@/server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** List all automations for the store. */
export async function GET(): Promise<Response> {
  try {
    const automations = await listAutomations();
    return Response.json({ automations });
  } catch (error) {
    return handleApiError(error, { route: 'automations' });
  }
}

/** Create an automation. Requires `settings:manage`. */
export async function POST(request: Request): Promise<Response> {
  const denied = await guard('settings:manage', { route: 'automations' });
  if (denied) return denied;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Invalid body.' }, { status: 400 });
  }

  try {
    const result = await createAutomation({
      name: typeof body.name === 'string' ? body.name : '',
      description: typeof body.description === 'string' ? body.description : null,
      trigger: body.trigger as never,
      matchType: body.matchType as never,
      conditions: body.conditions,
      actions: body.actions,
      ...(typeof body.enabled === 'boolean' ? { enabled: body.enabled } : {}),
    });
    if ('error' in result) return Response.json({ error: result.error }, { status: 400 });
    return Response.json({ automation: result }, { status: 201 });
  } catch (error) {
    return handleApiError(error, { route: 'automations', op: 'create' });
  }
}
