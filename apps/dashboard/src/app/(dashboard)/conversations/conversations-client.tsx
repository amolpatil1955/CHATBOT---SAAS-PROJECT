'use client';

import {
  Avatar,
  AvatarFallback,
  Badge,
  Button,
  Card,
  Input,
  ScrollArea,
  Skeleton,
  Textarea,
  type BadgeProps,
} from '@chatbot-pro/ui';
import {
  Archive,
  ArchiveRestore,
  Download,
  Globe,
  Monitor,
  Search,
  Smartphone,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

interface Visitor {
  browser?: string;
  os?: string;
  device?: string;
  source?: string;
  language?: string;
  country?: string;
}
interface Inbox {
  id: string;
  title: string | null;
  visitorId: string | null;
  state: 'ACTIVE' | 'ARCHIVED';
  messageCount: number;
  lastMessageAt: string | null;
  preview: string;
  read: boolean;
  tags: string[];
  visitor: Visitor | null;
}
interface Note {
  id: string;
  text: string;
  createdAt: string;
}
interface Message {
  id: string;
  role: 'USER' | 'ASSISTANT' | 'SYSTEM';
  content: string;
  model: string | null;
  totalTokens: number | null;
  latencyMs: number | null;
  createdAt: string;
}
interface Detail extends Inbox {
  summary: string | null;
  model: string | null;
  totalTokens: number;
  totalCostUsd: number;
  notes: Note[];
  messages: Message[];
}
interface Stats {
  total: number;
  unread: number;
  archived: number;
}

const initials = (s: string | null): string =>
  s
    ? s
        .replace(/[^a-z0-9]/gi, '')
        .slice(0, 2)
        .toUpperCase()
    : 'V';
const time = (iso: string | null): string => {
  if (!iso) return '';
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return 'now';
  if (m < 60) return `${m}m`;
  if (m < 1440) return `${Math.round(m / 60)}h`;
  return `${Math.round(m / 1440)}d`;
};

type Filter = 'all' | 'unread' | 'archived';

export function ConversationsClient() {
  const [list, setList] = useState<Inbox[] | null>(null);
  const [stats, setStats] = useState<Stats>({ total: 0, unread: 0, archived: 0 });
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [note, setNote] = useState('');
  const [tagInput, setTagInput] = useState('');

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (filter === 'unread') params.set('filter', 'unread');
    if (filter === 'archived') params.set('state', 'ARCHIVED');
    if (filter === 'all') params.set('state', 'ACTIVE');
    if (q.trim()) params.set('q', q.trim());
    try {
      const res = await fetch(`/api/conversations?${params}`, { cache: 'no-store' });
      if (res.ok) {
        const d = (await res.json()) as { conversations: Inbox[]; stats: Stats };
        setList(d.conversations);
        setStats(d.stats);
      } else setList([]);
    } catch {
      setList([]);
    }
  }, [filter, q]);

  useEffect(() => {
    void load();
  }, [load]);

  const open = useCallback(async (id: string) => {
    setSelectedId(id);
    setDetail(null);
    const res = await fetch(`/api/conversations/${id}`, { cache: 'no-store' });
    if (res.ok) {
      setDetail((await res.json()) as Detail);
      setList((prev) => prev?.map((c) => (c.id === id ? { ...c, read: true } : c)) ?? null);
    }
  }, []);

  const patch = useCallback(
    async (id: string, body: Record<string, unknown>) => {
      const res = await fetch(`/api/conversations/${id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (res.ok) setDetail((await res.json()) as Detail);
      await load();
    },
    [load],
  );

  const remove = useCallback(
    async (id: string) => {
      setList((prev) => prev?.filter((c) => c.id !== id) ?? null);
      if (selectedId === id) {
        setSelectedId(null);
        setDetail(null);
      }
      await fetch(`/api/conversations/${id}`, { method: 'DELETE' }).catch(() => {});
      await load();
    },
    [selectedId, load],
  );

  return (
    <div className="grid min-h-[calc(100svh-13rem)] grid-cols-1 gap-4 lg:grid-cols-[380px_1fr]">
      {/* List pane */}
      <Card className="flex flex-col gap-0 overflow-hidden py-0">
        <div className="flex flex-col gap-3 border-b p-4">
          <div className="relative">
            <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
            <Input
              placeholder="Search conversations…"
              className="pl-9"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="flex gap-1">
            {(['all', 'unread', 'archived'] as Filter[]).map((f) => (
              <Button
                key={f}
                variant={filter === f ? 'secondary' : 'ghost'}
                size="sm"
                className="flex-1 capitalize"
                onClick={() => setFilter(f)}
              >
                {f}
                {f === 'unread' && stats.unread > 0 ? (
                  <Badge variant="default" className="ml-1 px-1.5 text-[10px]">
                    {stats.unread}
                  </Badge>
                ) : null}
              </Button>
            ))}
          </div>
        </div>
        <ScrollArea className="flex-1">
          {list === null ? (
            <div className="flex flex-col gap-2 p-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : list.length === 0 ? (
            <div className="text-muted-foreground p-8 text-center text-sm">
              No conversations{filter !== 'all' ? ` in ${filter}` : ''} yet.
            </div>
          ) : (
            <ul className="divide-border divide-y">
              {list.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    onClick={() => void open(c.id)}
                    className={`hover:bg-accent/50 flex w-full gap-3 px-4 py-3 text-left transition-colors ${selectedId === c.id ? 'bg-accent' : ''}`}
                  >
                    <Avatar className="size-9 shrink-0">
                      <AvatarFallback className="bg-muted text-xs font-semibold">
                        {initials(c.visitorId)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-center gap-2">
                        <span
                          className={`truncate text-sm ${c.read ? 'font-medium' : 'font-semibold'}`}
                        >
                          {c.title ?? c.visitorId ?? 'Conversation'}
                        </span>
                        {!c.read ? (
                          <span className="bg-primary size-2 shrink-0 rounded-full" />
                        ) : null}
                        <span className="text-muted-foreground ml-auto shrink-0 text-xs">
                          {time(c.lastMessageAt)}
                        </span>
                      </div>
                      <span className="text-muted-foreground truncate text-xs">
                        {c.preview || 'No messages'}
                      </span>
                      {c.tags.length > 0 ? (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {c.tags.map((t) => (
                            <Badge key={t} variant="outline" className="px-1.5 text-[10px]">
                              {t}
                            </Badge>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>
      </Card>

      {/* Detail pane */}
      <Card className="flex flex-col gap-0 overflow-hidden py-0">
        {!selectedId ? (
          <div className="text-muted-foreground flex flex-1 items-center justify-center p-8 text-center text-sm">
            Select a conversation to view the full transcript, visitor details, and notes.
          </div>
        ) : !detail ? (
          <div className="flex flex-col gap-3 p-5">
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : (
          <ConversationDetailView
            detail={detail}
            note={note}
            setNote={setNote}
            tagInput={tagInput}
            setTagInput={setTagInput}
            onPatch={(b) => void patch(detail.id, b)}
            onDelete={() => void remove(detail.id)}
          />
        )}
      </Card>
    </div>
  );
}

function ConversationDetailView({
  detail,
  note,
  setNote,
  tagInput,
  setTagInput,
  onPatch,
  onDelete,
}: {
  detail: Detail;
  note: string;
  setNote: (v: string) => void;
  tagInput: string;
  setTagInput: (v: string) => void;
  onPatch: (body: Record<string, unknown>) => void;
  onDelete: () => void;
}) {
  const v = detail.visitor;
  const DeviceIcon = v?.device === 'Mobile' || v?.device === 'Tablet' ? Smartphone : Monitor;
  const stateBadge: { label: string; variant: BadgeProps['variant'] } =
    detail.state === 'ARCHIVED'
      ? { label: 'Archived', variant: 'secondary' }
      : { label: 'Active', variant: 'success' };

  return (
    <>
      <div className="flex items-center gap-2 border-b p-4">
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-2">
            <span className="truncate text-sm font-semibold">{detail.title ?? 'Conversation'}</span>
            <Badge variant={stateBadge.variant}>{stateBadge.label}</Badge>
          </div>
          <span className="text-muted-foreground text-xs">
            {detail.messageCount} messages · {detail.totalTokens.toLocaleString()} tokens · $
            {detail.totalCostUsd.toFixed(4)}
          </span>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPatch({ state: detail.state === 'ARCHIVED' ? 'ACTIVE' : 'ARCHIVED' })}
        >
          {detail.state === 'ARCHIVED' ? (
            <ArchiveRestore className="size-4" />
          ) : (
            <Archive className="size-4" />
          )}
          {detail.state === 'ARCHIVED' ? 'Restore' : 'Archive'}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          title="Export"
          onClick={() =>
            window.open(`/api/chat/conversations/${detail.id}/export?format=md`, '_blank')
          }
        >
          <Download className="size-4" />
        </Button>
        <Button variant="ghost" size="icon" title="Delete" onClick={onDelete}>
          <Trash2 className="size-4" />
        </Button>
      </div>

      <div className="grid flex-1 grid-cols-1 overflow-hidden xl:grid-cols-[1fr_260px]">
        {/* Transcript */}
        <ScrollArea className="border-r">
          <div className="flex flex-col gap-3 p-4">
            {detail.messages.length === 0 ? (
              <p className="text-muted-foreground py-8 text-center text-sm">No messages.</p>
            ) : (
              detail.messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'USER' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm ${
                      m.role === 'USER' ? 'bg-primary text-primary-foreground' : 'bg-muted'
                    }`}
                  >
                    <p className="whitespace-pre-wrap break-words">{m.content}</p>
                    <div
                      className={`mt-1 text-[10px] ${m.role === 'USER' ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}
                    >
                      {new Date(m.createdAt).toLocaleString()}
                      {m.model ? ` · ${m.model}` : ''}
                      {m.latencyMs ? ` · ${m.latencyMs}ms` : ''}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </ScrollArea>

        {/* Sidebar: visitor + tags + notes */}
        <ScrollArea className="hidden xl:block">
          <div className="flex flex-col gap-4 p-4">
            <div className="flex flex-col gap-2">
              <span className="text-muted-foreground text-xs font-semibold uppercase">Visitor</span>
              <div className="text-sm">
                <div className="text-muted-foreground flex items-center gap-2 text-xs">
                  <Globe className="size-3.5" /> {v?.country ?? 'Unknown location'} ·{' '}
                  {v?.language ?? '—'}
                </div>
                <div className="text-muted-foreground mt-1 flex items-center gap-2 text-xs">
                  <DeviceIcon className="size-3.5" /> {v?.device ?? '—'} · {v?.browser ?? '—'} ·{' '}
                  {v?.os ?? '—'}
                </div>
                {v?.source ? (
                  <div className="text-muted-foreground mt-1 truncate text-xs">
                    Source: {v.source}
                  </div>
                ) : null}
                {detail.visitorId ? (
                  <div className="text-muted-foreground mt-1 truncate text-xs">
                    ID: {detail.visitorId}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-muted-foreground text-xs font-semibold uppercase">Tags</span>
              <div className="flex flex-wrap gap-1">
                {detail.tags.map((t) => (
                  <Badge key={t} variant="secondary" className="gap-1">
                    {t}
                    <button
                      type="button"
                      onClick={() => onPatch({ tags: detail.tags.filter((x) => x !== t) })}
                      className="hover:text-foreground"
                    >
                      <X className="size-3" />
                    </button>
                  </Badge>
                ))}
              </div>
              <div className="flex gap-1">
                <Input
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  placeholder="Add tag"
                  className="h-8 text-xs"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && tagInput.trim()) {
                      onPatch({ tags: [...detail.tags, tagInput.trim()] });
                      setTagInput('');
                    }
                  }}
                />
                <Button
                  size="icon"
                  variant="outline"
                  className="size-8"
                  onClick={() => {
                    if (tagInput.trim()) {
                      onPatch({ tags: [...detail.tags, tagInput.trim()] });
                      setTagInput('');
                    }
                  }}
                >
                  <Tag className="size-3.5" />
                </Button>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-muted-foreground text-xs font-semibold uppercase">
                Internal notes
              </span>
              {detail.notes.map((n) => (
                <div key={n.id} className="bg-muted/50 group rounded-md p-2 text-xs">
                  <p className="whitespace-pre-wrap">{n.text}</p>
                  <div className="text-muted-foreground mt-1 flex items-center justify-between">
                    <span>{new Date(n.createdAt).toLocaleDateString()}</span>
                    <button
                      type="button"
                      className="opacity-0 transition-opacity group-hover:opacity-100"
                      onClick={() => onPatch({ deleteNoteId: n.id })}
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                </div>
              ))}
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add a private note…"
                className="min-h-16 text-xs"
              />
              <Button
                size="sm"
                variant="outline"
                disabled={!note.trim()}
                onClick={() => {
                  onPatch({ addNote: note.trim() });
                  setNote('');
                }}
              >
                Add note
              </Button>
            </div>
          </div>
        </ScrollArea>
      </div>
    </>
  );
}
