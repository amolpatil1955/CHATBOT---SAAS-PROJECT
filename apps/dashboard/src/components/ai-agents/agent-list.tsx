'use client';

import {
  Button,
  Card,
  CardContent,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
  Skeleton,
  Tabs,
  TabsList,
  TabsTrigger,
} from '@chatbot-pro/ui';
import { Bot, Copy, MoreHorizontal, Pause, Pencil, Play, Plus, Search, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';

import type { AgentStatus, AiAgent } from '@/lib/agents';

import { AgentAvatar, AgentStatusBadge } from '@/components/ai-agents/agent-meta';
import { formatNumber, formatPercent } from '@/lib/format';

type StatusFilter = 'all' | AgentStatus;

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'draft', label: 'Draft' },
  { value: 'paused', label: 'Paused' },
];

export function AgentList() {
  const [agents, setAgents] = useState<AiAgent[] | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');

  const load = useCallback(async () => {
    const res = await fetch('/api/agents', { cache: 'no-store' });
    if (res.ok) setAgents(((await res.json()) as { agents: AiAgent[] }).agents);
    else setAgents([]);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const list = useMemo(() => agents ?? [], [agents]);

  const counts = useMemo(() => {
    const base: Record<StatusFilter, number> = { all: list.length, active: 0, draft: 0, paused: 0 };
    for (const agent of list) base[agent.status] += 1;
    return base;
  }, [list]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return list.filter((agent) => {
      const matchesStatus = filter === 'all' || agent.status === filter;
      const matchesQuery =
        q === '' ||
        agent.name.toLowerCase().includes(q) ||
        agent.description.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [list, filter, query]);

  const removeAgent = useCallback(
    async (id: string) => {
      await fetch(`/api/agents/${id}`, { method: 'DELETE' });
      void load();
    },
    [load],
  );

  const toggleStatus = useCallback(
    async (agent: AiAgent) => {
      const next = agent.status === 'active' ? 'paused' : 'active';
      await fetch(`/api/agents/${agent.id}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status: next }),
      });
      void load();
    },
    [load],
  );

  const duplicateAgent = useCallback(
    async (agent: AiAgent) => {
      await fetch(`/api/agents/${agent.id}/duplicate`, { method: 'POST' });
      void load();
    },
    [load],
  );

  if (agents === null) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-60 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={filter} onValueChange={(value) => setFilter(value as StatusFilter)}>
          <TabsList>
            {FILTERS.map((item) => (
              <TabsTrigger key={item.value} value={item.value}>
                {item.label}
                <span className="text-muted-foreground ml-1.5 text-xs tabular-nums">
                  {counts[item.value]}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:max-w-xs">
          <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search agents…"
            className="pl-9"
            aria-label="Search agents"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState hasAgents={list.length > 0} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((agent) => (
            <AgentCard
              key={agent.id}
              agent={agent}
              onDelete={() => void removeAgent(agent.id)}
              onToggleStatus={() => void toggleStatus(agent)}
              onDuplicate={() => void duplicateAgent(agent)}
            />
          ))}
          <CreateCard />
        </div>
      )}
    </div>
  );
}

function AgentCard({
  agent,
  onDelete,
  onToggleStatus,
  onDuplicate,
}: {
  agent: AiAgent;
  onDelete: () => void;
  onToggleStatus: () => void;
  onDuplicate: () => void;
}) {
  const editHref = `/ai-agents/${agent.id}`;
  const isDraft = agent.status === 'draft';

  return (
    <Card className="group gap-0 py-0 transition-shadow hover:shadow-md">
      <CardContent className="flex h-full flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <AgentAvatar accent={agent.accent} initials={agent.initials} />
            <div className="flex min-w-0 flex-col">
              <Link
                href={editHref}
                className="hover:text-primary truncate font-medium transition-colors"
              >
                {agent.name}
              </Link>
              <span className="text-muted-foreground truncate text-xs">{agent.model}</span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <AgentStatusBadge status={agent.status} />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7 opacity-0 transition-opacity group-hover:opacity-100 data-[state=open]:opacity-100"
                  aria-label="Agent actions"
                >
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem asChild>
                  <Link href={editHref}>
                    <Pencil /> Edit
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onDuplicate}>
                  <Copy /> Duplicate
                </DropdownMenuItem>
                {!isDraft && (
                  <DropdownMenuItem onClick={onToggleStatus}>
                    {agent.status === 'active' ? (
                      <>
                        <Pause /> Pause
                      </>
                    ) : (
                      <>
                        <Play /> Activate
                      </>
                    )}
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={onDelete}>
                  <Trash2 /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <p className="text-muted-foreground line-clamp-2 text-pretty text-sm">
          {agent.description}
        </p>

        <div className="mt-auto grid grid-cols-2 gap-3 border-t pt-4">
          <div className="flex flex-col">
            <span className="text-muted-foreground text-xs">Conversations</span>
            <span className="font-semibold tabular-nums">{formatNumber(agent.conversations)}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-muted-foreground text-xs">Resolution</span>
            <span className="font-semibold tabular-nums">
              {isDraft ? '—' : formatPercent(agent.resolutionRate)}
            </span>
          </div>
        </div>

        <Button variant="outline" size="sm" className="w-full" asChild>
          <Link href={editHref}>Configure</Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function CreateCard() {
  return (
    <Link
      href="/ai-agents/new"
      className="border-border/70 text-muted-foreground hover:border-primary/50 hover:text-foreground hover:bg-accent/30 flex min-h-[15rem] flex-col items-center justify-center gap-2 rounded-xl border border-dashed transition-colors"
    >
      <span className="bg-muted flex size-10 items-center justify-center rounded-full">
        <Plus className="size-5" />
      </span>
      <span className="text-sm font-medium">Create a new agent</span>
      <span className="text-xs">Start from a blank template</span>
    </Link>
  );
}

function EmptyState({ hasAgents }: { hasAgents: boolean }) {
  return (
    <Card className="border-dashed py-0 shadow-none">
      <CardContent className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
        <span className="bg-muted text-muted-foreground flex size-12 items-center justify-center rounded-full">
          <Bot className="size-6" />
        </span>
        <div className="flex flex-col gap-1">
          <p className="font-medium">
            {hasAgents ? 'No agents match your filters' : 'No agents yet'}
          </p>
          <p className="text-muted-foreground text-sm">
            {hasAgents
              ? 'Try a different search or status filter.'
              : 'Create your first AI agent to start answering customers.'}
          </p>
        </div>
        {!hasAgents && (
          <Button asChild className="mt-1">
            <Link href="/ai-agents/new">
              <Plus /> New agent
            </Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
