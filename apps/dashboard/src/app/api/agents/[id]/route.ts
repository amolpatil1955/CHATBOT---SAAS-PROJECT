import { deleteAgent, getAgent, updateAgent, type AgentInput } from '@chatbot-pro/core/agents';

import { guard, handleApiError } from '@/server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** Get one agent. */
export async function GET(_request: Request, { params }: Ctx): Promise<Response> {
  const { id } = await params;
  try {
    const agent = await getAgent(id);
    if (!agent) return Response.json({ error: 'Agent not found.' }, { status: 404 });
    return Response.json({ agent });
  } catch (error) {
    return handleApiError(error, { route: 'agents/:id' });
  }
}

/** Update an agent. Requires `agents:manage`. */
export async function PATCH(request: Request, { params }: Ctx): Promise<Response> {
  const denied = await guard('agents:manage', { route: 'agents/:id' });
  if (denied) return denied;

  const { id } = await params;
  let body: AgentInput;
  try {
    body = (await request.json()) as AgentInput;
  } catch {
    return Response.json({ error: 'Invalid body.' }, { status: 400 });
  }

  try {
    const result = await updateAgent(id, body);
    if (result === null) return Response.json({ error: 'Agent not found.' }, { status: 404 });
    if ('error' in result) return Response.json({ error: result.error }, { status: 400 });
    return Response.json({ agent: result });
  } catch (error) {
    return handleApiError(error, { route: 'agents/:id', op: 'update' });
  }
}

/** Delete an agent. Requires `agents:manage`. */
export async function DELETE(_request: Request, { params }: Ctx): Promise<Response> {
  const denied = await guard('agents:manage', { route: 'agents/:id', op: 'delete' });
  if (denied) return denied;

  const { id } = await params;
  try {
    const ok = await deleteAgent(id);
    if (!ok) return Response.json({ error: 'Agent not found.' }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) {
    return handleApiError(error, { route: 'agents/:id', op: 'delete' });
  }
}
