import { duplicateAgent } from '@chatbot-pro/core/agents';

import { guard, handleApiError } from '@/server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** Duplicate an agent as a new draft. Requires `agents:manage`. */
export async function POST(_request: Request, { params }: Ctx): Promise<Response> {
  const denied = await guard('agents:manage', { route: 'agents/:id/duplicate' });
  if (denied) return denied;

  const { id } = await params;
  try {
    const agent = await duplicateAgent(id);
    if (!agent) return Response.json({ error: 'Agent not found.' }, { status: 404 });
    return Response.json({ agent }, { status: 201 });
  } catch (error) {
    return handleApiError(error, { route: 'agents/:id/duplicate' });
  }
}
