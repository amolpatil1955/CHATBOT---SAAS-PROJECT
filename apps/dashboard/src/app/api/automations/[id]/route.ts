import {
  deleteAutomation,
  getAutomation,
  listAutomationRuns,
  updateAutomation,
} from '@chatbot-pro/core/automation';

import { guard, handleApiError } from '@/server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** Automation detail + recent run history. */
export async function GET(_request: Request, { params }: Ctx): Promise<Response> {
  const { id } = await params;
  try {
    const [automation, runs] = await Promise.all([getAutomation(id), listAutomationRuns(id, 30)]);
    if (!automation) return Response.json({ error: 'Automation not found.' }, { status: 404 });
    return Response.json({ automation, runs });
  } catch (error) {
    return handleApiError(error, { route: 'automations/:id' });
  }
}

/** Update or toggle an automation. Requires `settings:manage`. */
export async function PATCH(request: Request, { params }: Ctx): Promise<Response> {
  const denied = await guard('settings:manage', { route: 'automations/:id' });
  if (denied) return denied;

  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Invalid body.' }, { status: 400 });
  }

  try {
    const result = await updateAutomation(id, {
      ...(typeof body.name === 'string' ? { name: body.name } : {}),
      ...('description' in body
        ? { description: (body.description as string | null) ?? null }
        : {}),
      ...(typeof body.enabled === 'boolean' ? { enabled: body.enabled } : {}),
      ...(typeof body.trigger === 'string' ? { trigger: body.trigger as never } : {}),
      ...(typeof body.matchType === 'string' ? { matchType: body.matchType as never } : {}),
      ...('conditions' in body ? { conditions: body.conditions } : {}),
      ...('actions' in body ? { actions: body.actions } : {}),
    });
    if (result === null) return Response.json({ error: 'Automation not found.' }, { status: 404 });
    if ('error' in result) return Response.json({ error: result.error }, { status: 400 });
    return Response.json({ automation: result });
  } catch (error) {
    return handleApiError(error, { route: 'automations/:id', op: 'update' });
  }
}

/** Delete an automation. Requires `settings:manage`. */
export async function DELETE(_request: Request, { params }: Ctx): Promise<Response> {
  const denied = await guard('settings:manage', { route: 'automations/:id', op: 'delete' });
  if (denied) return denied;

  const { id } = await params;
  try {
    const ok = await deleteAutomation(id);
    if (!ok) return Response.json({ error: 'Automation not found.' }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) {
    return handleApiError(error, { route: 'automations/:id', op: 'delete' });
  }
}
