import { testAutomation } from '@chatbot-pro/core/automation';

import { guard, handleApiError } from '@/server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** Dry-run an automation against a sample message. Requires `settings:manage`. */
export async function POST(request: Request, { params }: Ctx): Promise<Response> {
  const denied = await guard('settings:manage', { route: 'automations/:id/test' });
  if (denied) return denied;

  const { id } = await params;
  let sample = '';
  try {
    sample = ((await request.json()) as { message?: string }).message ?? '';
  } catch {
    sample = '';
  }

  try {
    const result = await testAutomation(id, sample);
    if (!result) return Response.json({ error: 'Automation not found.' }, { status: 404 });
    return Response.json(result);
  } catch (error) {
    return handleApiError(error, { route: 'automations/:id/test' });
  }
}
