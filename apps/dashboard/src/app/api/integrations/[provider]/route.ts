import {
  connectWebhook,
  disconnectIntegration,
  getIntegration,
  listIntegrationEvents,
  reconnectShopify,
  testWebhook,
  WEBHOOK_EVENTS,
  type IntegrationProvider,
  type WebhookEvent,
} from '@chatbot-pro/core/integrations';
import { startShopifySync } from '@chatbot-pro/core/sync';

import { guard, handleApiError } from '@/server/api';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ provider: string }> };
const PROVIDERS = new Set<IntegrationProvider>(['shopify', 'website', 'webhook', 'mcp']);

function parseProvider(raw: string): IntegrationProvider | null {
  return PROVIDERS.has(raw as IntegrationProvider) ? (raw as IntegrationProvider) : null;
}

/** Integration detail + recent activity log. */
export async function GET(_request: Request, { params }: Ctx): Promise<Response> {
  const provider = parseProvider((await params).provider);
  if (!provider) return Response.json({ error: 'Unknown integration.' }, { status: 404 });
  try {
    const [integration, events] = await Promise.all([
      getIntegration(provider),
      listIntegrationEvents(provider, 25),
    ]);
    if (!integration) return Response.json({ error: 'Unknown integration.' }, { status: 404 });
    return Response.json({ integration, events });
  } catch (error) {
    return handleApiError(error, { route: 'integrations/:provider' });
  }
}

/** Connect / update the Outbound Webhook. Body: `{ url, events?, rotateSecret? }`. */
export async function PATCH(request: Request, { params }: Ctx): Promise<Response> {
  const denied = await guard('settings:manage', { route: 'integrations/:provider' });
  if (denied) return denied;

  const provider = parseProvider((await params).provider);
  if (provider !== 'webhook') {
    return Response.json({ error: 'This integration is not configurable here.' }, { status: 400 });
  }

  let body: { url?: unknown; events?: unknown; rotateSecret?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: 'Invalid body.' }, { status: 400 });
  }
  if (typeof body.url !== 'string')
    return Response.json({ error: 'A URL is required.' }, { status: 400 });

  const events = Array.isArray(body.events)
    ? body.events.filter((e): e is WebhookEvent => WEBHOOK_EVENTS.includes(e as WebhookEvent))
    : undefined;

  try {
    const result = await connectWebhook({
      url: body.url,
      ...(events ? { events } : {}),
      ...(body.rotateSecret === true ? { rotateSecret: true } : {}),
    });
    if (!result.ok) return Response.json({ error: result.error }, { status: 400 });
    return Response.json({
      integration: result.integration,
      ...(result.secret ? { secret: result.secret } : {}),
    });
  } catch (error) {
    return handleApiError(error, { route: 'integrations/:provider', op: 'connect' });
  }
}

/** Provider actions. Body: `{ action: 'test' | 'sync' | 'reconnect' }`. */
export async function POST(request: Request, { params }: Ctx): Promise<Response> {
  const denied = await guard('settings:manage', { route: 'integrations/:provider' });
  if (denied) return denied;

  const provider = parseProvider((await params).provider);
  if (!provider) return Response.json({ error: 'Unknown integration.' }, { status: 404 });

  let action = '';
  try {
    action = ((await request.json()) as { action?: string }).action ?? '';
  } catch {
    action = '';
  }

  try {
    if (provider === 'webhook' && action === 'test') {
      const result = await testWebhook();
      return Response.json(result, { status: result.ok ? 200 : 502 });
    }
    if (provider === 'shopify' && action === 'sync') {
      const { jobId } = await startShopifySync({ trigger: 'manual' });
      return Response.json({ ok: true, jobId }, { status: 202 });
    }
    if (provider === 'shopify' && action === 'reconnect') {
      await reconnectShopify();
      return Response.json({ ok: true });
    }
    return Response.json({ error: 'Unsupported action for this integration.' }, { status: 400 });
  } catch (error) {
    return handleApiError(error, { route: 'integrations/:provider', op: action });
  }
}

/** Disconnect an integration (webhook or Shopify). */
export async function DELETE(_request: Request, { params }: Ctx): Promise<Response> {
  const denied = await guard('settings:manage', { route: 'integrations/:provider', op: 'delete' });
  if (denied) return denied;

  const provider = parseProvider((await params).provider);
  if (!provider) return Response.json({ error: 'Unknown integration.' }, { status: 404 });
  try {
    const result = await disconnectIntegration(provider);
    if (!result.ok) return Response.json({ error: result.error }, { status: 400 });
    return Response.json({ ok: true });
  } catch (error) {
    return handleApiError(error, { route: 'integrations/:provider', op: 'delete' });
  }
}
