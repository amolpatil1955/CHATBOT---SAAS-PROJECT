import { randomUUID } from 'node:crypto';

import {
  conversationRepository,
  type ConversationRecord,
  type MessageRecord,
} from '@chatbot-pro/conversation';

import { resolveDashboardStore } from '../store';

import type { ConversationState } from '@chatbot-pro/database';

/**
 * Conversations use-case layer (the dashboard "inbox"). Notes, tags, read-state
 * and captured visitor info live in the conversation's JSON `metadata`, so no
 * schema change is needed; everything is store-scoped.
 */

export interface ConversationNote {
  id: string;
  text: string;
  createdAt: string;
}

export interface VisitorInfo {
  browser?: string;
  os?: string;
  device?: string;
  source?: string;
  language?: string;
  country?: string;
  ip?: string;
}

interface ConvMeta {
  notes?: ConversationNote[];
  tags?: string[];
  read?: boolean;
  visitor?: VisitorInfo;
}

export interface InboxConversation {
  id: string;
  title: string | null;
  visitorId: string | null;
  state: ConversationState;
  messageCount: number;
  totalCostUsd: number;
  lastMessageAt: string | null;
  createdAt: string;
  preview: string;
  read: boolean;
  tags: string[];
  visitor: VisitorInfo | null;
}

export interface ConversationDetail extends InboxConversation {
  summary: string | null;
  model: string | null;
  totalTokens: number;
  notes: ConversationNote[];
  messages: MessageRecord[];
}

const metaOf = (record: ConversationRecord): ConvMeta => (record.metadata as ConvMeta | null) ?? {};

function toInbox(record: ConversationRecord, preview: string): InboxConversation {
  const m = metaOf(record);
  return {
    id: record.id,
    title: record.title,
    visitorId: record.visitorId,
    state: record.state,
    messageCount: record.messageCount,
    totalCostUsd: record.totalCostUsd,
    lastMessageAt: record.lastMessageAt,
    createdAt: record.createdAt,
    preview: preview.slice(0, 160),
    read: m.read ?? false,
    tags: m.tags ?? [],
    visitor: m.visitor ?? null,
  };
}

export interface ListInboxOptions {
  storeId?: string;
  state?: ConversationState;
  query?: string;
  tag?: string;
  unreadOnly?: boolean;
  limit?: number;
}

/** The conversation inbox: list with previews, tags, read-state, visitor summary. */
export async function listConversationsInbox(
  options: ListInboxOptions = {},
): Promise<InboxConversation[]> {
  const storeId = options.storeId ?? (await resolveDashboardStore());
  const limit = options.limit ?? 100;

  const snippets = new Map<string, string>();
  let records: ConversationRecord[];

  if (options.query?.trim()) {
    const results = await conversationRepository.search(storeId, options.query, limit);
    records = results.map((r) => {
      snippets.set(r.conversation.id, r.snippet);
      return r.conversation;
    });
  } else {
    records = await conversationRepository.list({
      storeId,
      ...(options.state ? { state: options.state } : {}),
      limit,
    });
  }

  if (options.state) records = records.filter((r) => r.state === options.state);

  const lasts = await conversationRepository.lastMessages(records.map((r) => r.id));
  let items = records.map((r) => toInbox(r, snippets.get(r.id) ?? lasts.get(r.id)?.content ?? ''));

  if (options.unreadOnly) items = items.filter((i) => !i.read);
  if (options.tag) items = items.filter((i) => i.tags.includes(options.tag!));
  return items;
}

/** All distinct tags in use (for the filter UI). */
export async function listConversationTags(storeId?: string): Promise<string[]> {
  const sid = storeId ?? (await resolveDashboardStore());
  const records = await conversationRepository.list({ storeId: sid, limit: 200 });
  const tags = new Set<string>();
  for (const r of records) for (const t of metaOf(r).tags ?? []) tags.add(t);
  return [...tags].sort();
}

/** Full detail (messages + visitor + notes). Marks the conversation read. */
export async function getConversationDetail(
  id: string,
  storeId?: string,
): Promise<ConversationDetail | null> {
  const sid = storeId ?? (await resolveDashboardStore());
  const conv = await conversationRepository.get(id, sid);
  if (!conv) return null;

  const [messages] = await Promise.all([
    conversationRepository.getMessages(id, { order: 'asc', limit: 500 }),
  ]);

  const m = metaOf(conv);
  if (!m.read) await conversationRepository.updateMetadata(id, { read: true }, sid);

  return {
    ...toInbox(conv, ''),
    read: true,
    summary: conv.summary,
    model: conv.model,
    totalTokens: conv.totalTokens,
    notes: m.notes ?? [],
    messages,
  };
}

export async function addConversationNote(
  id: string,
  text: string,
  storeId?: string,
): Promise<ConversationNote | null> {
  const sid = storeId ?? (await resolveDashboardStore());
  const conv = await conversationRepository.get(id, sid);
  if (!conv) return null;
  const note: ConversationNote = {
    id: randomUUID(),
    text: text.slice(0, 2000),
    createdAt: new Date().toISOString(),
  };
  const notes = [...(metaOf(conv).notes ?? []), note];
  await conversationRepository.updateMetadata(id, { notes }, sid);
  return note;
}

export async function deleteConversationNote(
  id: string,
  noteId: string,
  storeId?: string,
): Promise<boolean> {
  const sid = storeId ?? (await resolveDashboardStore());
  const conv = await conversationRepository.get(id, sid);
  if (!conv) return false;
  const notes = (metaOf(conv).notes ?? []).filter((n) => n.id !== noteId);
  await conversationRepository.updateMetadata(id, { notes }, sid);
  return true;
}

export async function setConversationTags(
  id: string,
  tags: string[],
  storeId?: string,
): Promise<boolean> {
  const sid = storeId ?? (await resolveDashboardStore());
  const clean = [...new Set(tags.map((t) => t.trim()).filter(Boolean))].slice(0, 20);
  const result = await conversationRepository.updateMetadata(id, { tags: clean }, sid);
  return result !== null;
}

export async function setConversationRead(
  id: string,
  read: boolean,
  storeId?: string,
): Promise<boolean> {
  const sid = storeId ?? (await resolveDashboardStore());
  const result = await conversationRepository.updateMetadata(id, { read }, sid);
  return result !== null;
}

export async function setConversationState(
  id: string,
  state: ConversationState,
  storeId?: string,
): Promise<boolean> {
  const sid = storeId ?? (await resolveDashboardStore());
  const conv = await conversationRepository.get(id, sid);
  if (!conv) return false;
  await conversationRepository.setState(id, state);
  return true;
}

export async function deleteConversation(id: string, storeId?: string): Promise<boolean> {
  const sid = storeId ?? (await resolveDashboardStore());
  const conv = await conversationRepository.get(id, sid);
  if (!conv) return false;
  await conversationRepository.delete(id);
  return true;
}

/** Inbox counters for the header. */
export async function getConversationStats(
  storeId?: string,
): Promise<{ total: number; unread: number; archived: number }> {
  const sid = storeId ?? (await resolveDashboardStore());
  const records = await conversationRepository.list({ storeId: sid, limit: 200 });
  let unread = 0;
  let archived = 0;
  for (const r of records) {
    if (r.state === 'ARCHIVED') archived += 1;
    if (!(metaOf(r).read ?? false)) unread += 1;
  }
  return { total: records.length, unread, archived };
}

/** Capture visitor info (browser/os/device/source/language/country) from request headers. */
export function parseVisitorInfo(headers: {
  userAgent?: string | null;
  referer?: string | null;
  language?: string | null;
  country?: string | null;
  ip?: string | null;
}): VisitorInfo {
  const ua = headers.userAgent ?? '';
  const browser = /edg/i.test(ua)
    ? 'Edge'
    : /chrome|crios/i.test(ua)
      ? 'Chrome'
      : /firefox|fxios/i.test(ua)
        ? 'Firefox'
        : /safari/i.test(ua)
          ? 'Safari'
          : /opr|opera/i.test(ua)
            ? 'Opera'
            : 'Unknown';
  const os = /windows/i.test(ua)
    ? 'Windows'
    : /android/i.test(ua)
      ? 'Android'
      : /iphone|ipad|ipod/i.test(ua)
        ? 'iOS'
        : /mac os/i.test(ua)
          ? 'macOS'
          : /linux/i.test(ua)
            ? 'Linux'
            : 'Unknown';
  const device = /mobile|iphone|ipod|android.*mobile/i.test(ua)
    ? 'Mobile'
    : /ipad|tablet|android/i.test(ua)
      ? 'Tablet'
      : 'Desktop';
  let source: string | undefined;
  if (headers.referer) {
    try {
      source = new URL(headers.referer).host;
    } catch {
      source = headers.referer;
    }
  }
  const language = headers.language?.split(',')[0]?.trim() || undefined;
  const out: VisitorInfo = { browser, os, device };
  if (source) out.source = source;
  if (language) out.language = language;
  if (headers.country) out.country = headers.country;
  if (headers.ip) out.ip = headers.ip;
  return out;
}
