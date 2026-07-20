import { createAgent, listAgents, type AgentInput } from '@chatbot-pro/core/agents';

import { guard, handleApiError } from '@/server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** List all agents for the store. */
export async function GET(): Promise<Response> {
  try {
    const agents = await listAgents();
    return Response.json({ agents });
  } catch (error) {
    return handleApiError(error, { route: 'agents' });
  }
}

/** Create an agent. Requires `agents:manage`. */
export async function POST(request: Request): Promise<Response> {
  const denied = await guard('agents:manage', { route: 'agents' });
  if (denied) return denied;

  let body: AgentInput;
  try {
    body = (await request.json()) as AgentInput;
  } catch {
    return Response.json({ error: 'Invalid body.' }, { status: 400 });
  }

  try {
    const result = await createAgent(body);
    if ('error' in result) return Response.json({ error: result.error }, { status: 400 });
    return Response.json({ agent: result }, { status: 201 });
  } catch (error) {
    return handleApiError(error, { route: 'agents', op: 'create' });
  }
}
