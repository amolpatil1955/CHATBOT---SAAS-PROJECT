import { listIntegrations } from '@chatbot-pro/core/integrations';

import { handleApiError } from '@/server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** List every integration with its live status. */
export async function GET(): Promise<Response> {
  try {
    const integrations = await listIntegrations();
    return Response.json({ integrations });
  } catch (error) {
    return handleApiError(error, { route: 'integrations' });
  }
}
