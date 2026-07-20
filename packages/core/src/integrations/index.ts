import { createHmac, randomBytes } from 'node:crypto';

import { type Prisma, prisma } from '@chatbot-pro/database';

import { resolveDashboardStore } from '../store';

/**
 * Integrations use-case layer. Each integration reports a *live* status derived
 * from real data — no mock connections. Shopify, website sources, and MCP keep
 * their own dedicated tables and are surfaced here read-only (with deep links to
 * where they're managed). Outbound Webhooks are fully configurable here: connect
 * with a URL + signing secret, send real signed test deliveries, disconnect, and
 * every delivery is recorded to the activity log.
 */

export type IntegrationProvider = 'shopify' | 'webhook' | 'website' | 'mcp';
export type IntegrationStatus = 'connected' | 'disconnected' | 'error';

export const WEBHOOK_EVENTS = [
  'conversation.created',
  'conversation.resolved',
  'website.indexed',
  'sync.completed',
] as const;
export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

const SHOPIFY_SOURCES = [
  'SHOPIFY_PRODUCT',
  'SHOPIFY_COLLECTION',
  'SHOPIFY_PAGE',
  'SHOPIFY_ARTICLE',
  'SHOPIFY_POLICY',
] as const;

export interface IntegrationView {
  provider: IntegrationProvider;
  name: string;
  category: string;
  description: string;
  /** True when the integration exposes a connect/disconnect config form here. */
  configurable: boolean;
  /** Where the integration is primarily managed (deep link). */
  managedHref: string | null;
  status: IntegrationStatus;
  connected: boolean;
  /** One-line human status, e.g. "aurora.myshopify.com · 214 products synced". */
  summary: string;
  lastEventAt: string | null;
  /** Sanitized config (never contains the signing secret). */
  config: Record<string, unknown> | null;
  detail: Record<string, unknown>;
}

export interface IntegrationEventView {
  id: string;
  type: string;
  status: 'success' | 'failed' | 'info';
  message: string | null;
  detail: unknown;
  createdAt: string;
}

const CATALOG: Record<
  IntegrationProvider,
  {
    name: string;
    category: string;
    description: string;
    configurable: boolean;
    managedHref: string | null;
  }
> = {
  shopify: {
    name: 'Shopify',
    category: 'Commerce',
    description: 'Sync products, collections, pages, and policies into your knowledge base.',
    configurable: false,
    managedHref: '/knowledge-base/shopify',
  },
  website: {
    name: 'Website',
    category: 'Knowledge',
    description: 'Fetch your site with Firecrawl so the assistant can answer from your pages.',
    configurable: false,
    managedHref: '/knowledge-base',
  },
  webhook: {
    name: 'Outbound Webhooks',
    category: 'Developer',
    description: 'POST signed JSON to your endpoint when conversations, fetches, and syncs happen.',
    configurable: true,
    managedHref: null,
  },
  mcp: {
    name: 'MCP & API Keys',
    category: 'Developer',
    description: 'Give tools and agents programmatic access to search and your catalog.',
    configurable: false,
    managedHref: '/settings',
  },
};

// ── Helpers ──────────────────────────────────────────────────────────────────

interface WebhookConfig {
  url: string;
  secret: string;
  events: WebhookEvent[];
}

function readWebhookConfig(raw: unknown): WebhookConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const c = raw as Record<string, unknown>;
  if (typeof c.url !== 'string' || !c.url) return null;
  const events = Array.isArray(c.events)
    ? c.events.filter((e): e is WebhookEvent => WEBHOOK_EVENTS.includes(e as WebhookEvent))
    : [...WEBHOOK_EVENTS];
  return { url: c.url, secret: typeof c.secret === 'string' ? c.secret : '', events };
}

/** Validate an outbound webhook URL. Must be an absolute http(s) URL. */
export function validateWebhookUrl(url: string): { ok: boolean; error?: string } {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, error: 'Enter a valid absolute URL (including https://).' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'URL must use http or https.' };
  }
  return { ok: true };
}

function sign(secret: string, body: string): string {
  return `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;
}

function timeAgo(date: Date | null): string {
  if (!date) return 'never';
  const s = Math.floor((Date.now() - date.getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86_400)}d ago`;
}

async function logEvent(
  integrationId: string,
  type: string,
  status: 'success' | 'failed' | 'info',
  message: string,
  detail?: Prisma.InputJsonValue,
): Promise<void> {
  await prisma.integrationEvent.create({
    data: { integrationId, type, status, message, ...(detail !== undefined ? { detail } : {}) },
  });
  await prisma.integration.update({
    where: { id: integrationId },
    data: { lastEventAt: new Date() },
  });
}

// ── Status assembly ──────────────────────────────────────────────────────────

async function shopifyView(storeId: string): Promise<IntegrationView> {
  const store = await prisma.store.findUnique({ where: { id: storeId } });
  const productCount = await prisma.document.count({
    where: { storeId, source: { in: [...SHOPIFY_SOURCES] } },
  });
  const connected = !!store && !store.uninstalledAt;
  const lastSync = store?.lastShopifySyncAt ?? null;
  return {
    provider: 'shopify',
    ...CATALOG.shopify,
    status: connected ? 'connected' : 'disconnected',
    connected,
    summary: connected
      ? `${store?.shopifyDomain} · ${productCount} item${productCount === 1 ? '' : 's'} · synced ${timeAgo(lastSync)}`
      : 'Store disconnected',
    lastEventAt: lastSync?.toISOString() ?? null,
    config: store
      ? {
          domain: store.shopifyDomain,
          plan: store.planName,
          currency: store.currency,
          country: store.country,
        }
      : null,
    detail: { productCount, domain: store?.shopifyDomain ?? null },
  };
}

async function websiteView(storeId: string): Promise<IntegrationView> {
  const [total, done, lastSite, pages] = await Promise.all([
    prisma.websiteSource.count({ where: { storeId } }),
    prisma.websiteSource.count({ where: { storeId, status: 'READY' } }),
    prisma.websiteSource.findFirst({ where: { storeId }, orderBy: { createdAt: 'desc' } }),
    prisma.document.count({ where: { storeId, source: 'WEBSITE' } }),
  ]);
  const connected = total > 0;
  return {
    provider: 'website',
    ...CATALOG.website,
    status: connected ? 'connected' : 'disconnected',
    connected,
    summary: connected
      ? `${pages} page${pages === 1 ? '' : 's'} indexed · ${done} site${done === 1 ? '' : 's'} · ${timeAgo(lastSite?.createdAt ?? null)}`
      : 'No websites yet',
    lastEventAt: lastSite?.createdAt.toISOString() ?? null,
    config: null,
    detail: { pages, sites: total, ready: done },
  };
}

async function mcpView(storeId: string): Promise<IntegrationView> {
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { organizationId: true },
  });
  const orgId = store?.organizationId;
  const [active, lastUsed] = orgId
    ? await Promise.all([
        prisma.apiKey.count({ where: { organizationId: orgId, revokedAt: null } }),
        prisma.apiKey.findFirst({
          where: { organizationId: orgId, revokedAt: null, lastUsedAt: { not: null } },
          orderBy: { lastUsedAt: 'desc' },
          select: { lastUsedAt: true },
        }),
      ])
    : [0, null];
  const connected = active > 0;
  return {
    provider: 'mcp',
    ...CATALOG.mcp,
    status: connected ? 'connected' : 'disconnected',
    connected,
    summary: connected
      ? `${active} active key${active === 1 ? '' : 's'}${lastUsed?.lastUsedAt ? ` · used ${timeAgo(lastUsed.lastUsedAt)}` : ''}`
      : 'No API keys yet',
    lastEventAt: lastUsed?.lastUsedAt?.toISOString() ?? null,
    config: null,
    detail: { activeKeys: active },
  };
}

async function webhookView(storeId: string): Promise<IntegrationView> {
  const row = await prisma.integration.findUnique({
    where: { storeId_provider: { storeId, provider: 'webhook' } },
  });
  const cfg = readWebhookConfig(row?.config);
  const connected = row?.status === 'connected' && !!cfg;
  return {
    provider: 'webhook',
    ...CATALOG.webhook,
    status: (row?.status as IntegrationStatus) ?? 'disconnected',
    connected,
    summary:
      connected && cfg
        ? `${cfg.url} · ${cfg.events.length} event${cfg.events.length === 1 ? '' : 's'}`
        : 'Not connected',
    lastEventAt: row?.lastEventAt?.toISOString() ?? null,
    config: cfg ? { url: cfg.url, events: cfg.events, hasSecret: !!cfg.secret } : null,
    detail: { availableEvents: [...WEBHOOK_EVENTS] },
  };
}

/** Every integration with its live status, ordered for display. */
export async function listIntegrations(): Promise<IntegrationView[]> {
  const storeId = await resolveDashboardStore();
  return Promise.all([
    shopifyView(storeId),
    websiteView(storeId),
    webhookView(storeId),
    mcpView(storeId),
  ]);
}

export async function getIntegration(
  provider: IntegrationProvider,
): Promise<IntegrationView | null> {
  const storeId = await resolveDashboardStore();
  switch (provider) {
    case 'shopify':
      return shopifyView(storeId);
    case 'website':
      return websiteView(storeId);
    case 'mcp':
      return mcpView(storeId);
    case 'webhook':
      return webhookView(storeId);
    default:
      return null;
  }
}

// ── Webhook: connect / update / disconnect ─────────────────────────────────────

export interface ConnectWebhookInput {
  url: string;
  events?: WebhookEvent[];
  /** Regenerate the signing secret. Ignored on first connect (always generated). */
  rotateSecret?: boolean;
}

export async function connectWebhook(
  input: ConnectWebhookInput,
): Promise<{ ok: boolean; error?: string; integration?: IntegrationView; secret?: string }> {
  const check = validateWebhookUrl(input.url);
  if (!check.ok) return { ok: false, error: check.error ?? 'Invalid URL.' };

  const storeId = await resolveDashboardStore();
  const existing = await prisma.integration.findUnique({
    where: { storeId_provider: { storeId, provider: 'webhook' } },
  });
  const prev = readWebhookConfig(existing?.config);
  const secret =
    !prev?.secret || input.rotateSecret
      ? `whsec_${randomBytes(24).toString('base64url')}`
      : prev.secret;
  const events =
    input.events && input.events.length > 0
      ? input.events.filter((e) => WEBHOOK_EVENTS.includes(e))
      : (prev?.events ?? [...WEBHOOK_EVENTS]);

  const config: WebhookConfig = { url: input.url, secret, events };
  const row = await prisma.integration.upsert({
    where: { storeId_provider: { storeId, provider: 'webhook' } },
    create: {
      storeId,
      provider: 'webhook',
      status: 'connected',
      config: config as unknown as Prisma.InputJsonValue,
    },
    update: {
      status: 'connected',
      lastError: null,
      config: config as unknown as Prisma.InputJsonValue,
    },
  });
  await logEvent(
    row.id,
    'connect',
    'info',
    existing ? 'Webhook configuration updated' : 'Webhook connected',
    {
      url: input.url,
    },
  );

  const view = await webhookView(storeId);
  // Return the secret only when it was (re)generated so the UI can show it once.
  const revealed = !prev?.secret || input.rotateSecret;
  return { ok: true, integration: view, ...(revealed ? { secret } : {}) };
}

export async function disconnectIntegration(
  provider: IntegrationProvider,
): Promise<{ ok: boolean; error?: string }> {
  const storeId = await resolveDashboardStore();
  if (provider === 'webhook') {
    const row = await prisma.integration.findUnique({
      where: { storeId_provider: { storeId, provider: 'webhook' } },
    });
    if (!row) return { ok: false, error: 'Not connected.' };
    await prisma.integration.update({ where: { id: row.id }, data: { status: 'disconnected' } });
    await logEvent(row.id, 'disconnect', 'info', 'Webhook disconnected');
    return { ok: true };
  }
  if (provider === 'shopify') {
    await prisma.store.update({ where: { id: storeId }, data: { uninstalledAt: new Date() } });
    return { ok: true };
  }
  return { ok: false, error: 'This integration cannot be disconnected here.' };
}

export async function reconnectShopify(): Promise<{ ok: boolean }> {
  const storeId = await resolveDashboardStore();
  await prisma.store.update({ where: { id: storeId }, data: { uninstalledAt: null } });
  return { ok: true };
}

// ── Webhook delivery ───────────────────────────────────────────────────────────

async function deliver(
  cfg: WebhookConfig,
  event: string,
  data: Record<string, unknown>,
): Promise<{ ok: boolean; httpStatus?: number; error?: string; ms: number }> {
  const started = Date.now();
  const payload = JSON.stringify({ event, createdAt: new Date().toISOString(), data });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(cfg.url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'user-agent': 'ChatBotPro-Webhooks/1.0',
        'x-chatbotpro-event': event,
        'x-chatbotpro-signature': sign(cfg.secret, payload),
      },
      body: payload,
      signal: controller.signal,
    });
    return { ok: res.ok, httpStatus: res.status, ms: Date.now() - started };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.name === 'AbortError'
            ? 'Timed out after 10s'
            : error.message
          : 'Delivery failed',
      ms: Date.now() - started,
    };
  } finally {
    clearTimeout(timer);
  }
}

/** Send a signed `ping` delivery to the configured endpoint and log the result. */
export async function testWebhook(): Promise<{
  ok: boolean;
  error?: string;
  httpStatus?: number;
  ms?: number;
}> {
  const storeId = await resolveDashboardStore();
  const row = await prisma.integration.findUnique({
    where: { storeId_provider: { storeId, provider: 'webhook' } },
  });
  const cfg = readWebhookConfig(row?.config);
  if (!row || !cfg) return { ok: false, error: 'Connect a webhook first.' };

  const result = await deliver(cfg, 'ping', { message: 'Test delivery from ChatBot Pro', storeId });
  await logEvent(
    row.id,
    'test',
    result.ok ? 'success' : 'failed',
    result.ok
      ? `Test delivered (HTTP ${result.httpStatus}) in ${result.ms}ms`
      : `Test failed: ${result.error ?? `HTTP ${result.httpStatus}`}`,
    { httpStatus: result.httpStatus ?? null, ms: result.ms },
  );
  if (!result.ok) {
    await prisma.integration.update({
      where: { id: row.id },
      data: { lastError: result.error ?? `HTTP ${result.httpStatus}` },
    });
  }
  return result;
}

/**
 * Fan a real product event out to the configured webhook (fire-and-forget from
 * callers). Skips silently when no webhook is connected or the event isn't
 * subscribed. Every attempt is logged.
 */
export async function dispatchWebhook(
  storeId: string,
  event: WebhookEvent,
  data: Record<string, unknown>,
): Promise<void> {
  const row = await prisma.integration.findUnique({
    where: { storeId_provider: { storeId, provider: 'webhook' } },
  });
  if (!row || row.status !== 'connected') return;
  const cfg = readWebhookConfig(row.config);
  if (!cfg || !cfg.events.includes(event)) return;

  const result = await deliver(cfg, event, data);
  await logEvent(
    row.id,
    'delivery',
    result.ok ? 'success' : 'failed',
    result.ok
      ? `${event} delivered (HTTP ${result.httpStatus}) in ${result.ms}ms`
      : `${event} failed: ${result.error ?? `HTTP ${result.httpStatus}`}`,
    { event, httpStatus: result.httpStatus ?? null, ms: result.ms },
  );
}

// ── Activity log ────────────────────────────────────────────────────────────────

/** Recent activity for an integration. Shopify/website map their own job tables. */
export async function listIntegrationEvents(
  provider: IntegrationProvider,
  limit = 20,
): Promise<IntegrationEventView[]> {
  const storeId = await resolveDashboardStore();

  if (provider === 'webhook') {
    const row = await prisma.integration.findUnique({
      where: { storeId_provider: { storeId, provider: 'webhook' } },
      select: { id: true },
    });
    if (!row) return [];
    const events = await prisma.integrationEvent.findMany({
      where: { integrationId: row.id },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return events.map((e) => ({
      id: e.id,
      type: e.type,
      status: e.status as IntegrationEventView['status'],
      message: e.message,
      detail: e.detail,
      createdAt: e.createdAt.toISOString(),
    }));
  }

  if (provider === 'shopify') {
    const jobs = await prisma.shopifySyncJob.findMany({
      where: { storeId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return jobs.map((j) => ({
      id: j.id,
      type: 'sync',
      status: j.status === 'COMPLETED' ? 'success' : j.status === 'FAILED' ? 'failed' : 'info',
      message:
        j.status === 'FAILED'
          ? `Sync failed: ${j.error ?? 'unknown error'}`
          : `${j.status.toLowerCase()} · ${j.resourcesSynced} synced (${j.resourcesCreated} new, ${j.resourcesUpdated} updated)`,
      detail: { trigger: j.trigger, incremental: j.incremental },
      createdAt: j.createdAt.toISOString(),
    }));
  }

  if (provider === 'website') {
    const sites = await prisma.websiteSource.findMany({
      where: { storeId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return sites.map((s) => ({
      id: s.id,
      type: 'website',
      status: s.status === 'READY' ? 'success' : s.status === 'FAILED' ? 'failed' : 'info',
      message:
        s.status === 'FAILED'
          ? `Fetch failed: ${s.error ?? 'unknown error'}`
          : `${s.status.toLowerCase()} · ${s.pagesCrawled} page${s.pagesCrawled === 1 ? '' : 's'} · ${s.url}`,
      detail: { url: s.url },
      createdAt: s.createdAt.toISOString(),
    }));
  }

  return [];
}
