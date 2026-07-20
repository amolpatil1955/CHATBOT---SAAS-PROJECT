import { createHash, randomBytes } from 'node:crypto';

import { prisma } from '@chatbot-pro/database';

import { resolveDashboardStore } from '../store';

function hashKey(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

export interface ApiKeyView {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  lastUsedAt: string | null;
  createdAt: string;
  revoked: boolean;
}

/** Returned only from `createApiKey` — the raw key is never stored or shown again. */
export interface CreatedApiKey extends ApiKeyView {
  key: string;
}

/** The resolved scope of an authenticated key. */
export interface ApiKeyScope {
  keyId: string;
  organizationId: string;
  storeId: string | null;
  scopes: string[];
}

interface ApiKeyRow {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  lastUsedAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}

function toView(row: ApiKeyRow): ApiKeyView {
  return {
    id: row.id,
    name: row.name,
    prefix: row.prefix,
    scopes: row.scopes,
    lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    revoked: row.revokedAt !== null,
  };
}

async function resolveOrg(organizationId?: string): Promise<string> {
  if (organizationId) return organizationId;
  const storeId = await resolveDashboardStore();
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { organizationId: true },
  });
  return store!.organizationId;
}

/** Create an API key. The raw key is returned once and only its hash is stored. */
export async function createApiKey(input: {
  name: string;
  organizationId?: string;
  storeId?: string;
  scopes?: string[];
}): Promise<CreatedApiKey> {
  const storeId = input.storeId ?? (await resolveDashboardStore());
  const organizationId = await resolveOrg(input.organizationId);
  const raw = `cbp_sk_${randomBytes(24).toString('base64url')}`;
  const prefix = `${raw.slice(0, 14)}…`;

  const row = await prisma.apiKey.create({
    data: {
      organizationId,
      storeId,
      name: input.name.slice(0, 80) || 'API key',
      prefix,
      keyHash: hashKey(raw),
      scopes: input.scopes ?? ['mcp'],
    },
  });
  return { ...toView(row), key: raw };
}

/** List an organization's API keys (metadata only). */
export async function listApiKeys(organizationId?: string): Promise<ApiKeyView[]> {
  const orgId = await resolveOrg(organizationId);
  const rows = await prisma.apiKey.findMany({
    where: { organizationId: orgId },
    orderBy: { createdAt: 'desc' },
  });
  return rows.map(toView);
}

/** Revoke a key (soft-delete). */
export async function revokeApiKey(id: string, organizationId?: string): Promise<boolean> {
  const orgId = await resolveOrg(organizationId);
  const row = await prisma.apiKey.findUnique({ where: { id }, select: { organizationId: true } });
  if (!row || row.organizationId !== orgId) return false;
  await prisma.apiKey.update({ where: { id }, data: { revokedAt: new Date() } });
  return true;
}

/** Authenticate a raw key, returning its scope (or null if invalid/revoked). */
export async function authenticateApiKey(raw: string): Promise<ApiKeyScope | null> {
  if (!raw || !raw.startsWith('cbp_sk_')) return null;
  const row = await prisma.apiKey.findUnique({ where: { keyHash: hashKey(raw) } });
  if (!row || row.revokedAt) return null;
  void prisma.apiKey
    .update({ where: { id: row.id }, data: { lastUsedAt: new Date() } })
    .catch(() => {});
  return {
    keyId: row.id,
    organizationId: row.organizationId,
    storeId: row.storeId,
    scopes: row.scopes,
  };
}
