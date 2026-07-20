import { conversationRepository } from '@chatbot-pro/conversation';
import { type Prisma, prisma } from '@chatbot-pro/database';

import {
  addConversationNote,
  setConversationRead,
  setConversationState,
  setConversationTags,
} from '../conversations';
import { resolveDashboardStore } from '../store';

/**
 * Automation use-case layer: no-code rules that run against conversations. When
 * a trigger fires (a new message from the widget, a new conversation, …) the
 * engine evaluates each enabled rule's conditions and, on a match, applies real
 * actions — tagging, archiving, flagging unread, or leaving an internal note.
 * Every evaluation that matches (or errors) is recorded to the run history.
 */

export const AUTOMATION_TRIGGERS = [
  'message.received',
  'conversation.created',
  'conversation.resolved',
] as const;
export type AutomationTrigger = (typeof AUTOMATION_TRIGGERS)[number];

export const CONDITION_FIELDS = ['message', 'conversation_title'] as const;
export type ConditionField = (typeof CONDITION_FIELDS)[number];

export const CONDITION_OPS = [
  'contains',
  'not_contains',
  'equals',
  'starts_with',
  'regex',
  'any',
] as const;
export type ConditionOp = (typeof CONDITION_OPS)[number];

export const ACTION_TYPES = ['add_tag', 'archive', 'mark_unread', 'add_note'] as const;
export type ActionType = (typeof ACTION_TYPES)[number];

export interface AutomationCondition {
  field: ConditionField;
  op: ConditionOp;
  value: string;
}
export interface AutomationAction {
  type: ActionType;
  value?: string;
}

export interface AutomationView {
  id: string;
  name: string;
  description: string | null;
  enabled: boolean;
  trigger: AutomationTrigger;
  matchType: 'all' | 'any';
  conditions: AutomationCondition[];
  actions: AutomationAction[];
  runCount: number;
  matchCount: number;
  lastRunAt: string | null;
  createdAt: string;
}

export interface AutomationRunView {
  id: string;
  status: 'matched' | 'skipped' | 'error';
  trigger: string;
  message: string | null;
  conversationId: string | null;
  createdAt: string;
}

// ── Parsing / validation ───────────────────────────────────────────────────────

function parseConditions(raw: unknown): AutomationCondition[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((c): AutomationCondition | null => {
      if (!c || typeof c !== 'object') return null;
      const o = c as Record<string, unknown>;
      const field = CONDITION_FIELDS.includes(o.field as ConditionField)
        ? (o.field as ConditionField)
        : null;
      const op = CONDITION_OPS.includes(o.op as ConditionOp) ? (o.op as ConditionOp) : null;
      if (!field || !op) return null;
      return { field, op, value: typeof o.value === 'string' ? o.value.slice(0, 500) : '' };
    })
    .filter((c): c is AutomationCondition => c !== null)
    .slice(0, 10);
}

function parseActions(raw: unknown): AutomationAction[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((a): AutomationAction | null => {
      if (!a || typeof a !== 'object') return null;
      const o = a as Record<string, unknown>;
      const type = ACTION_TYPES.includes(o.type as ActionType) ? (o.type as ActionType) : null;
      if (!type) return null;
      return { type, ...(typeof o.value === 'string' ? { value: o.value.slice(0, 500) } : {}) };
    })
    .filter((a): a is AutomationAction => a !== null)
    .slice(0, 10);
}

function parseTrigger(raw: unknown): AutomationTrigger {
  return AUTOMATION_TRIGGERS.includes(raw as AutomationTrigger)
    ? (raw as AutomationTrigger)
    : 'message.received';
}

interface AutomationRow {
  id: string;
  name: string;
  description: string | null;
  enabled: boolean;
  trigger: string;
  matchType: string;
  conditions: Prisma.JsonValue;
  actions: Prisma.JsonValue;
  runCount: number;
  matchCount: number;
  lastRunAt: Date | null;
  createdAt: Date;
}

function toView(row: AutomationRow): AutomationView {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    enabled: row.enabled,
    trigger: parseTrigger(row.trigger),
    matchType: row.matchType === 'any' ? 'any' : 'all',
    conditions: parseConditions(row.conditions),
    actions: parseActions(row.actions),
    runCount: row.runCount,
    matchCount: row.matchCount,
    lastRunAt: row.lastRunAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

// ── CRUD ────────────────────────────────────────────────────────────────────────

export async function listAutomations(): Promise<AutomationView[]> {
  const storeId = await resolveDashboardStore();
  const rows = await prisma.automation.findMany({
    where: { storeId },
    orderBy: { createdAt: 'desc' },
  });
  return rows.map(toView);
}

export async function getAutomation(id: string): Promise<AutomationView | null> {
  const storeId = await resolveDashboardStore();
  const row = await prisma.automation.findFirst({ where: { id, storeId } });
  return row ? toView(row) : null;
}

export interface AutomationInput {
  name: string;
  description?: string | null;
  trigger?: AutomationTrigger;
  matchType?: 'all' | 'any';
  conditions?: unknown;
  actions?: unknown;
  enabled?: boolean;
}

export async function createAutomation(
  input: AutomationInput,
): Promise<AutomationView | { error: string }> {
  const storeId = await resolveDashboardStore();
  const name = (input.name ?? '').trim();
  if (!name) return { error: 'A name is required.' };
  const actions = parseActions(input.actions);
  if (actions.length === 0) return { error: 'Add at least one action.' };

  const row = await prisma.automation.create({
    data: {
      storeId,
      name: name.slice(0, 120),
      description: input.description?.slice(0, 500) ?? null,
      enabled: input.enabled ?? true,
      trigger: parseTrigger(input.trigger),
      matchType: input.matchType === 'any' ? 'any' : 'all',
      conditions: parseConditions(input.conditions) as unknown as Prisma.InputJsonValue,
      actions: actions as unknown as Prisma.InputJsonValue,
    },
  });
  return toView(row);
}

export async function updateAutomation(
  id: string,
  patch: Partial<AutomationInput>,
): Promise<AutomationView | { error: string } | null> {
  const storeId = await resolveDashboardStore();
  const existing = await prisma.automation.findFirst({
    where: { id, storeId },
    select: { id: true },
  });
  if (!existing) return null;

  const data: Prisma.AutomationUpdateInput = {};
  if (patch.name !== undefined) {
    const name = patch.name.trim();
    if (!name) return { error: 'A name is required.' };
    data.name = name.slice(0, 120);
  }
  if (patch.description !== undefined) data.description = patch.description?.slice(0, 500) ?? null;
  if (patch.enabled !== undefined) data.enabled = patch.enabled;
  if (patch.trigger !== undefined) data.trigger = parseTrigger(patch.trigger);
  if (patch.matchType !== undefined) data.matchType = patch.matchType === 'any' ? 'any' : 'all';
  if (patch.conditions !== undefined)
    data.conditions = parseConditions(patch.conditions) as unknown as Prisma.InputJsonValue;
  if (patch.actions !== undefined) {
    const actions = parseActions(patch.actions);
    if (actions.length === 0) return { error: 'Add at least one action.' };
    data.actions = actions as unknown as Prisma.InputJsonValue;
  }

  const row = await prisma.automation.update({ where: { id }, data });
  return toView(row);
}

export async function setAutomationEnabled(id: string, enabled: boolean): Promise<boolean> {
  const storeId = await resolveDashboardStore();
  const existing = await prisma.automation.findFirst({
    where: { id, storeId },
    select: { id: true },
  });
  if (!existing) return false;
  await prisma.automation.update({ where: { id }, data: { enabled } });
  return true;
}

export async function deleteAutomation(id: string): Promise<boolean> {
  const storeId = await resolveDashboardStore();
  const existing = await prisma.automation.findFirst({
    where: { id, storeId },
    select: { id: true },
  });
  if (!existing) return false;
  await prisma.automation.delete({ where: { id } });
  return true;
}

export async function listAutomationRuns(id: string, limit = 25): Promise<AutomationRunView[]> {
  const storeId = await resolveDashboardStore();
  const existing = await prisma.automation.findFirst({
    where: { id, storeId },
    select: { id: true },
  });
  if (!existing) return [];
  const runs = await prisma.automationRun.findMany({
    where: { automationId: id },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
  return runs.map((r) => ({
    id: r.id,
    status: r.status as AutomationRunView['status'],
    trigger: r.trigger,
    message: r.message,
    conversationId: r.conversationId,
    createdAt: r.createdAt.toISOString(),
  }));
}

// ── Evaluation engine ─────────────────────────────────────────────────────────

export interface AutomationContext {
  conversationId: string;
  messageText: string;
  title?: string | null;
}

function fieldValue(field: ConditionField, ctx: AutomationContext): string {
  return field === 'conversation_title' ? (ctx.title ?? '') : ctx.messageText;
}

function evalCondition(cond: AutomationCondition, ctx: AutomationContext): boolean {
  if (cond.op === 'any') return true;
  const haystack = fieldValue(cond.field, ctx).toLowerCase();
  const needle = cond.value.toLowerCase();
  switch (cond.op) {
    case 'contains':
      return haystack.includes(needle);
    case 'not_contains':
      return !haystack.includes(needle);
    case 'equals':
      return haystack.trim() === needle.trim();
    case 'starts_with':
      return haystack.trimStart().startsWith(needle);
    case 'regex':
      try {
        return new RegExp(cond.value, 'i').test(fieldValue(cond.field, ctx));
      } catch {
        return false;
      }
    default:
      return false;
  }
}

/** True when the rule's conditions match the context under its matchType. */
export function conditionsMatch(
  conditions: AutomationCondition[],
  matchType: 'all' | 'any',
  ctx: AutomationContext,
): boolean {
  if (conditions.length === 0) return true; // no conditions ⇒ always run
  return matchType === 'any'
    ? conditions.some((c) => evalCondition(c, ctx))
    : conditions.every((c) => evalCondition(c, ctx));
}

function describeAction(action: AutomationAction): string {
  switch (action.type) {
    case 'add_tag':
      return `tagged "${action.value ?? ''}"`;
    case 'archive':
      return 'archived';
    case 'mark_unread':
      return 'flagged unread';
    case 'add_note':
      return 'added a note';
    default:
      return action.type;
  }
}

async function applyAction(
  action: AutomationAction,
  storeId: string,
  conversationId: string,
): Promise<void> {
  switch (action.type) {
    case 'add_tag': {
      const tag = (action.value ?? '').trim();
      if (!tag) return;
      const conv = await conversationRepository.get(conversationId, storeId);
      const current = ((conv?.metadata as { tags?: string[] } | null)?.tags ?? []).slice();
      if (!current.includes(tag)) current.push(tag);
      await setConversationTags(conversationId, current, storeId);
      return;
    }
    case 'archive':
      await setConversationState(conversationId, 'ARCHIVED', storeId);
      return;
    case 'mark_unread':
      await setConversationRead(conversationId, false, storeId);
      return;
    case 'add_note':
      if (action.value?.trim()) await addConversationNote(conversationId, action.value, storeId);
      return;
    default:
      return;
  }
}

/**
 * Run every enabled automation for `trigger` against `ctx`. Matches apply their
 * actions and are logged; non-matches are silent. Safe to fire-and-forget — a
 * failure in one rule never affects the caller or the other rules.
 */
export async function runAutomationsForEvent(
  storeId: string,
  trigger: AutomationTrigger,
  ctx: AutomationContext,
): Promise<void> {
  const rules = await prisma.automation.findMany({ where: { storeId, trigger, enabled: true } });
  for (const row of rules) {
    const view = toView(row);
    try {
      const matched = conditionsMatch(view.conditions, view.matchType, ctx);
      if (!matched) {
        await prisma.automation.update({
          where: { id: row.id },
          data: { runCount: { increment: 1 } },
        });
        continue;
      }
      const done: string[] = [];
      for (const action of view.actions) {
        await applyAction(action, storeId, ctx.conversationId);
        done.push(describeAction(action));
      }
      await prisma.automation.update({
        where: { id: row.id },
        data: { runCount: { increment: 1 }, matchCount: { increment: 1 }, lastRunAt: new Date() },
      });
      await prisma.automationRun.create({
        data: {
          automationId: row.id,
          conversationId: ctx.conversationId,
          trigger,
          status: 'matched',
          message: done.length ? `Matched → ${done.join(', ')}` : 'Matched (no actions)',
        },
      });
    } catch (error) {
      await prisma.automationRun
        .create({
          data: {
            automationId: row.id,
            conversationId: ctx.conversationId,
            trigger,
            status: 'error',
            message: error instanceof Error ? error.message.slice(0, 300) : 'Automation failed',
          },
        })
        .catch(() => {});
    }
  }
}

/**
 * Dry-run an automation against a sample message without touching any
 * conversation. Powers the "Test" button in the builder.
 */
export async function testAutomation(
  id: string,
  sampleMessage: string,
): Promise<{
  matched: boolean;
  results: { condition: AutomationCondition; passed: boolean }[];
  wouldRun: string[];
} | null> {
  const automation = await getAutomation(id);
  if (!automation) return null;
  const ctx: AutomationContext = {
    conversationId: '(sample)',
    messageText: sampleMessage,
    title: sampleMessage,
  };
  const results = automation.conditions.map((condition) => ({
    condition,
    passed: evalCondition(condition, ctx),
  }));
  const matched = conditionsMatch(automation.conditions, automation.matchType, ctx);
  return { matched, results, wouldRun: matched ? automation.actions.map(describeAction) : [] };
}
