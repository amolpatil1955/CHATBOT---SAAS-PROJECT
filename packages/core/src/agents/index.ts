import { CHAT_MODELS } from '@chatbot-pro/ai';
import { prisma } from '@chatbot-pro/database';

import { resolveDashboardStore } from '../store';

/**
 * AI Agents use-case layer: persistent assistant personas (model, instructions,
 * greeting, knowledge scope, widget theme). Everything the builder edits is
 * stored here; a published (active) agent can power the widget and is testable
 * live against the real knowledge base.
 */

export type AgentStatus = 'draft' | 'active' | 'paused';
export type WidgetPosition = 'right' | 'left';

export interface AgentWidgetTheme {
  accent: string;
  position: WidgetPosition;
  launcherLabel: string;
  showBranding: boolean;
}

export interface AgentView {
  id: string;
  name: string;
  description: string;
  status: AgentStatus;
  model: string; // display label
  modelId: string;
  temperature: number;
  systemPrompt: string;
  greeting: string;
  suggestedQuestions: string[];
  knowledgeSourceIds: string[];
  widget: AgentWidgetTheme;
  accent: string;
  conversations: number;
  resolutionRate: number;
  initials: string;
  updatedAt: string;
}

const STATUSES: AgentStatus[] = ['draft', 'active', 'paused'];
const VALID_MODEL_IDS = new Set(CHAT_MODELS.map((m) => m.id));

function modelLabel(modelId: string): string {
  return CHAT_MODELS.find((m) => m.id === modelId)?.label ?? modelId;
}

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'AI';
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return (words[0]![0]! + words[1]![0]!).toUpperCase();
}

function relativeTime(date: Date): string {
  const s = Math.floor((Date.now() - date.getTime()) / 1000);
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604_800) return `${Math.floor(s / 86_400)}d ago`;
  return date.toLocaleDateString();
}

interface AgentRow {
  id: string;
  name: string;
  description: string;
  status: string;
  modelId: string;
  temperature: number;
  systemPrompt: string;
  greeting: string;
  suggestedQuestions: string[];
  knowledgeSourceIds: string[];
  accent: string;
  widgetAccent: string;
  widgetPosition: string;
  launcherLabel: string;
  showBranding: boolean;
  updatedAt: Date;
}

function toView(
  row: AgentRow,
  stats?: { conversations: number; resolutionRate: number },
): AgentView {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    status: STATUSES.includes(row.status as AgentStatus) ? (row.status as AgentStatus) : 'draft',
    model: modelLabel(row.modelId),
    modelId: row.modelId,
    temperature: row.temperature,
    systemPrompt: row.systemPrompt,
    greeting: row.greeting,
    suggestedQuestions: row.suggestedQuestions,
    knowledgeSourceIds: row.knowledgeSourceIds,
    widget: {
      accent: row.widgetAccent,
      position: row.widgetPosition === 'left' ? 'left' : 'right',
      launcherLabel: row.launcherLabel,
      showBranding: row.showBranding,
    },
    accent: row.accent,
    conversations: stats?.conversations ?? 0,
    resolutionRate: stats?.resolutionRate ?? 0,
    initials: initialsOf(row.name),
    updatedAt: relativeTime(row.updatedAt),
  };
}

async function statsFor(
  storeId: string,
  agentIds: string[],
): Promise<Map<string, { conversations: number; resolutionRate: number }>> {
  const map = new Map<string, { conversations: number; resolutionRate: number }>();
  if (agentIds.length === 0) return map;
  const grouped = await prisma.conversation.groupBy({
    by: ['agentId', 'state'],
    where: { storeId, agentId: { in: agentIds } },
    _count: { _all: true },
  });
  const totals = new Map<string, { total: number; archived: number }>();
  for (const g of grouped) {
    if (!g.agentId) continue;
    const cur = totals.get(g.agentId) ?? { total: 0, archived: 0 };
    cur.total += g._count._all;
    if (g.state === 'ARCHIVED') cur.archived += g._count._all;
    totals.set(g.agentId, cur);
  }
  for (const [id, t] of totals) {
    map.set(id, { conversations: t.total, resolutionRate: t.total ? t.archived / t.total : 0 });
  }
  return map;
}

// ── CRUD ────────────────────────────────────────────────────────────────────────

export async function listAgents(): Promise<AgentView[]> {
  const storeId = await resolveDashboardStore();
  const rows = await prisma.agent.findMany({ where: { storeId }, orderBy: { updatedAt: 'desc' } });
  const stats = await statsFor(
    storeId,
    rows.map((r) => r.id),
  );
  return rows.map((r) => toView(r, stats.get(r.id)));
}

export async function getAgent(id: string): Promise<AgentView | null> {
  const storeId = await resolveDashboardStore();
  const row = await prisma.agent.findFirst({ where: { id, storeId } });
  if (!row) return null;
  const stats = await statsFor(storeId, [id]);
  return toView(row, stats.get(id));
}

export interface AgentInput {
  name: string;
  description?: string;
  status?: AgentStatus;
  modelId?: string;
  temperature?: number;
  systemPrompt?: string;
  greeting?: string;
  suggestedQuestions?: string[];
  knowledgeSourceIds?: string[];
  accent?: string;
  widget?: Partial<AgentWidgetTheme>;
}

function sanitizeModel(modelId: string | undefined): string {
  return modelId && VALID_MODEL_IDS.has(modelId) ? modelId : 'llama-3.3-70b-versatile';
}
function clampTemp(t: number | undefined): number {
  if (typeof t !== 'number' || Number.isNaN(t)) return 0.4;
  return Math.min(1, Math.max(0, t));
}
function cleanQuestions(q: unknown): string[] {
  if (!Array.isArray(q)) return [];
  return q
    .filter((x): x is string => typeof x === 'string')
    .map((x) => x.slice(0, 200))
    .filter(Boolean)
    .slice(0, 8);
}
function cleanIds(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === 'string').slice(0, 50);
}

export async function createAgent(input: AgentInput): Promise<AgentView | { error: string }> {
  const storeId = await resolveDashboardStore();
  const name = (input.name ?? '').trim();
  if (!name) return { error: 'A name is required.' };

  const w = input.widget ?? {};
  const row = await prisma.agent.create({
    data: {
      storeId,
      name: name.slice(0, 120),
      description: (input.description ?? '').slice(0, 500),
      status: STATUSES.includes(input.status as AgentStatus) ? input.status! : 'draft',
      modelId: sanitizeModel(input.modelId),
      temperature: clampTemp(input.temperature),
      systemPrompt: (input.systemPrompt ?? '').slice(0, 8000),
      greeting: (input.greeting ?? 'Hi! How can I help you today?').slice(0, 300),
      suggestedQuestions: cleanQuestions(input.suggestedQuestions),
      knowledgeSourceIds: cleanIds(input.knowledgeSourceIds),
      accent: (input.accent ?? 'violet').slice(0, 20),
      widgetAccent: (w.accent ?? '#7c5cff').slice(0, 20),
      widgetPosition: w.position === 'left' ? 'left' : 'right',
      launcherLabel: (w.launcherLabel ?? 'Chat with us').slice(0, 60),
      showBranding: w.showBranding ?? true,
    },
  });
  return toView(row);
}

export async function updateAgent(
  id: string,
  patch: AgentInput,
): Promise<AgentView | { error: string } | null> {
  const storeId = await resolveDashboardStore();
  const existing = await prisma.agent.findFirst({ where: { id, storeId }, select: { id: true } });
  if (!existing) return null;

  const data: Record<string, unknown> = {};
  if (patch.name !== undefined) {
    const name = patch.name.trim();
    if (!name) return { error: 'A name is required.' };
    data.name = name.slice(0, 120);
  }
  if (patch.description !== undefined) data.description = patch.description.slice(0, 500);
  if (patch.status !== undefined && STATUSES.includes(patch.status)) data.status = patch.status;
  if (patch.modelId !== undefined) data.modelId = sanitizeModel(patch.modelId);
  if (patch.temperature !== undefined) data.temperature = clampTemp(patch.temperature);
  if (patch.systemPrompt !== undefined) data.systemPrompt = patch.systemPrompt.slice(0, 8000);
  if (patch.greeting !== undefined) data.greeting = patch.greeting.slice(0, 300);
  if (patch.suggestedQuestions !== undefined)
    data.suggestedQuestions = cleanQuestions(patch.suggestedQuestions);
  if (patch.knowledgeSourceIds !== undefined)
    data.knowledgeSourceIds = cleanIds(patch.knowledgeSourceIds);
  if (patch.accent !== undefined) data.accent = patch.accent.slice(0, 20);
  if (patch.widget !== undefined) {
    const w = patch.widget;
    if (w.accent !== undefined) data.widgetAccent = w.accent.slice(0, 20);
    if (w.position !== undefined) data.widgetPosition = w.position === 'left' ? 'left' : 'right';
    if (w.launcherLabel !== undefined) data.launcherLabel = w.launcherLabel.slice(0, 60);
    if (w.showBranding !== undefined) data.showBranding = w.showBranding;
  }

  const row = await prisma.agent.update({ where: { id }, data });
  const stats = await statsFor(storeId, [id]);
  return toView(row, stats.get(id));
}

export async function deleteAgent(id: string): Promise<boolean> {
  const storeId = await resolveDashboardStore();
  const existing = await prisma.agent.findFirst({ where: { id, storeId }, select: { id: true } });
  if (!existing) return false;
  await prisma.agent.delete({ where: { id } });
  return true;
}

export async function duplicateAgent(id: string): Promise<AgentView | null> {
  const storeId = await resolveDashboardStore();
  const src = await prisma.agent.findFirst({ where: { id, storeId } });
  if (!src) return null;
  const row = await prisma.agent.create({
    data: {
      storeId,
      name: `${src.name} (copy)`.slice(0, 120),
      description: src.description,
      status: 'draft',
      modelId: src.modelId,
      temperature: src.temperature,
      systemPrompt: src.systemPrompt,
      greeting: src.greeting,
      suggestedQuestions: src.suggestedQuestions,
      knowledgeSourceIds: src.knowledgeSourceIds,
      accent: src.accent,
      widgetAccent: src.widgetAccent,
      widgetPosition: src.widgetPosition,
      launcherLabel: src.launcherLabel,
      showBranding: src.showBranding,
    },
  });
  return toView(row);
}

/**
 * The agent-config override used to run a live test turn through `streamChat`.
 * Returns null if the agent doesn't exist.
 */
export async function getAgentRuntimeConfig(
  id: string,
): Promise<{ storeId: string; model: string; systemPrompt: string; temperature: number } | null> {
  const storeId = await resolveDashboardStore();
  const row = await prisma.agent.findFirst({ where: { id, storeId } });
  if (!row) return null;
  return {
    storeId,
    model: sanitizeModel(row.modelId),
    systemPrompt: row.systemPrompt,
    temperature: clampTemp(row.temperature),
  };
}
