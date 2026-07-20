'use client';

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
  Separator,
  Skeleton,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from '@chatbot-pro/ui';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Copy,
  Cpu,
  Loader2,
  MessageSquareText,
  MoreHorizontal,
  Palette,
  Play,
  Send,
  Settings2,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  createDraft,
  deriveInitials,
  toDraft,
  type AgentDraft,
} from '@/components/ai-agents/agent-draft';
import { AgentAvatar } from '@/components/ai-agents/agent-meta';
import { AgentPreview } from '@/components/ai-agents/agent-preview';
import { Field } from '@/components/ai-agents/field';
import { KnowledgeSelector } from '@/components/ai-agents/knowledge-selector';
import { ModelSelector } from '@/components/ai-agents/model-selector';
import { PromptEditor } from '@/components/ai-agents/prompt-editor';
import { SuggestedQuestionsEditor } from '@/components/ai-agents/suggested-questions';
import { TemperatureControl } from '@/components/ai-agents/temperature-slider';
import { WidgetThemeEditor } from '@/components/ai-agents/widget-theme';
import { agentAccents, type AgentStatus, type AgentWidgetTheme, type AiAgent } from '@/lib/agents';

const serialize = (draft: AgentDraft): string => JSON.stringify(draft);

const TABS = [
  { value: 'general', label: 'General', icon: Settings2 },
  { value: 'model', label: 'Model', icon: Cpu },
  { value: 'instructions', label: 'Instructions', icon: MessageSquareText },
  { value: 'knowledge', label: 'Knowledge', icon: BookOpen },
  { value: 'widget', label: 'Widget', icon: Palette },
  { value: 'test', label: 'Test', icon: Play },
] as const;

const STATUS_OPTIONS: { value: AgentStatus; label: string; description: string }[] = [
  { value: 'draft', label: 'Draft', description: 'Only visible to your team.' },
  { value: 'active', label: 'Active', description: 'Live and answering customers.' },
  { value: 'paused', label: 'Paused', description: 'Temporarily stops responding.' },
];

export function AgentEditor({ mode, agentId }: { mode: 'create' | 'edit'; agentId?: string }) {
  const router = useRouter();
  const [draft, setDraft] = useState<AgentDraft>(() => createDraft());
  const [baseline, setBaseline] = useState(() => serialize(createDraft()));
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(mode === 'edit');
  const [notFound, setNotFound] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modelLabels, setModelLabels] = useState<Record<string, string>>({});
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  // Real model labels for the summary/header.
  useEffect(() => {
    void fetch('/api/chat/models', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { models: { id: string; label: string }[] }) => {
        setModelLabels(Object.fromEntries(d.models.map((m) => [m.id, m.label])));
      })
      .catch(() => {});
  }, []);

  // Load the agent in edit mode.
  useEffect(() => {
    if (mode !== 'edit' || !agentId) return;
    let active = true;
    void fetch(`/api/agents/${agentId}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { agent?: AiAgent } | null) => {
        if (!active) return;
        if (d?.agent) {
          const dr = toDraft(d.agent);
          setDraft(dr);
          setBaseline(serialize(dr));
          setLoadedId(d.agent.id);
        } else {
          setNotFound(true);
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) {
          setNotFound(true);
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [mode, agentId]);

  const dirty = useMemo(() => serialize(draft) !== baseline, [draft, baseline]);
  const initials = deriveInitials(draft.name);
  const canSave = draft.name.trim().length > 0;
  const modelLabel = modelLabels[draft.modelId] ?? draft.modelId;

  const update = (patch: Partial<AgentDraft>): void => setDraft((prev) => ({ ...prev, ...patch }));

  function updateWidget(patch: Partial<AgentWidgetTheme>): void {
    setDraft((prev) => {
      const next = { ...prev, widget: { ...prev.widget, ...patch } };
      if (patch.accent) {
        const match = agentAccents.find(
          (accent) => accent.hex.toLowerCase() === patch.accent!.toLowerCase(),
        );
        if (match) next.accent = match.id;
      }
      return next;
    });
  }

  const handleSave = useCallback(async (): Promise<void> => {
    if (!canSave || saving) return;
    setSaving(true);
    setError(null);
    const url = loadedId ? `/api/agents/${loadedId}` : '/api/agents';
    const method = loadedId ? 'PATCH' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(draft),
    });
    const d = (await res.json().catch(() => ({}))) as { agent?: AiAgent; error?: string };
    if (res.ok) {
      setBaseline(serialize(draft));
      setSaved(true);
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setSaved(false), 2200);
      if (method === 'POST' && d.agent?.id) {
        setLoadedId(d.agent.id);
        router.replace(`/ai-agents/${d.agent.id}`);
      }
    } else {
      setError(d.error ?? 'Failed to save.');
    }
    setSaving(false);
  }, [canSave, saving, loadedId, draft, router]);

  function handleDiscard(): void {
    // For an existing agent, re-fetch the persisted version; otherwise reset blank.
    if (loadedId) {
      void fetch(`/api/agents/${loadedId}`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((d: { agent?: AiAgent }) => {
          if (d.agent) {
            const dr = toDraft(d.agent);
            setDraft(dr);
            setBaseline(serialize(dr));
          }
        })
        .catch(() => {});
    } else {
      const fresh = createDraft();
      setDraft(fresh);
      setBaseline(serialize(fresh));
    }
  }

  const handleDelete = useCallback(async (): Promise<void> => {
    if (!loadedId) return;
    await fetch(`/api/agents/${loadedId}`, { method: 'DELETE' });
    router.push('/ai-agents');
  }, [loadedId, router]);

  const handleDuplicate = useCallback(async (): Promise<void> => {
    if (!loadedId) return;
    const res = await fetch(`/api/agents/${loadedId}/duplicate`, { method: 'POST' });
    const d = (await res.json().catch(() => ({}))) as { agent?: AiAgent };
    if (d.agent?.id) router.push(`/ai-agents/${d.agent.id}`);
  }, [loadedId, router]);

  if (loading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-16 w-full" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <Card className="flex flex-col items-center gap-3 p-12 text-center">
        <p className="font-medium">Agent not found</p>
        <Button asChild>
          <Link href="/ai-agents">Back to agents</Link>
        </Button>
      </Card>
    );
  }

  const published = draft.status === 'active';
  const primaryLabel = loadedId ? 'Save changes' : 'Create agent';

  return (
    <div className="flex flex-col gap-6">
      {/* Action bar */}
      <div className="bg-background/90 sticky top-16 z-20 flex flex-col gap-3 rounded-xl border px-4 py-3 shadow-sm backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <Button variant="ghost" size="icon" className="shrink-0" asChild>
            <Link href="/ai-agents" aria-label="Back to agents">
              <ArrowLeft />
            </Link>
          </Button>
          <AgentAvatar accent={draft.accent} initials={initials} className="hidden sm:flex" />
          <div className="flex min-w-0 flex-col">
            <div className="flex items-center gap-2">
              <span className="truncate font-semibold">
                {draft.name.trim() || 'Untitled agent'}
              </span>
              {dirty && (
                <span className="text-muted-foreground hidden text-xs font-normal sm:inline">
                  · Unsaved changes
                </span>
              )}
            </div>
            <span className="text-muted-foreground truncate text-xs">{modelLabel}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="mr-1 flex items-center gap-2 text-sm">
            <Switch
              checked={published}
              onCheckedChange={(checked) => update({ status: checked ? 'active' : 'draft' })}
              aria-label="Published"
            />
            <span
              className={cn('font-medium', published ? 'text-foreground' : 'text-muted-foreground')}
            >
              {published ? 'Published' : 'Draft'}
            </span>
          </div>

          {dirty && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDiscard}
              className="hidden sm:inline-flex"
            >
              Discard
            </Button>
          )}

          <Button
            size="sm"
            onClick={() => void handleSave()}
            disabled={!canSave || saving}
            className="min-w-28"
          >
            {saving ? (
              <>
                <Loader2 className="animate-spin" /> Saving
              </>
            ) : saved ? (
              <>
                <Check /> Saved
              </>
            ) : (
              primaryLabel
            )}
          </Button>

          {loadedId && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label="More actions">
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem onClick={() => void handleDuplicate()}>
                  <Copy /> Duplicate
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => void handleDelete()}>
                  <Trash2 /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-2 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_24rem]">
        {/* Left: configuration */}
        <div className="min-w-0">
          <Tabs defaultValue="general">
            <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 sm:w-fit">
              {TABS.map((tab) => {
                const Icon = tab.icon;
                return (
                  <TabsTrigger key={tab.value} value={tab.value}>
                    <Icon /> {tab.label}
                  </TabsTrigger>
                );
              })}
            </TabsList>

            {/* General */}
            <TabsContent value="general" className="flex flex-col gap-4">
              <Card>
                <CardHeader>
                  <CardTitle>Agent details</CardTitle>
                  <CardDescription>Basic information about this assistant.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-5">
                  <Field label="Name" htmlFor="agent-name">
                    <Input
                      id="agent-name"
                      value={draft.name}
                      onChange={(event) => update({ name: event.target.value })}
                      placeholder="e.g. Support Assistant"
                    />
                  </Field>
                  <Field
                    label="Description"
                    htmlFor="agent-description"
                    hint="A short summary shown on the agents list. Not visible to customers."
                  >
                    <Textarea
                      id="agent-description"
                      value={draft.description}
                      onChange={(event) => update({ description: event.target.value })}
                      rows={3}
                      placeholder="What does this agent do?"
                    />
                  </Field>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Status</CardTitle>
                  <CardDescription>Control whether this agent is live.</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {STATUS_OPTIONS.map((option) => {
                      const active = draft.status === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => update({ status: option.value })}
                          className={cn(
                            'flex flex-col gap-1 rounded-lg border p-3 text-left outline-none transition-colors',
                            'focus-visible:ring-ring/50 focus-visible:ring-2',
                            active
                              ? 'border-primary bg-primary/4 ring-primary/20 ring-1'
                              : 'border-border/70 hover:border-border hover:bg-accent/40',
                          )}
                        >
                          <span className="flex items-center justify-between text-sm font-medium">
                            {option.label}
                            {active && <Check className="text-primary size-4" strokeWidth={3} />}
                          </span>
                          <span className="text-muted-foreground text-xs leading-snug">
                            {option.description}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Model */}
            <TabsContent value="model" className="flex flex-col gap-4">
              <Card>
                <CardHeader>
                  <CardTitle>Model</CardTitle>
                  <CardDescription>
                    Choose the model that powers this agent’s responses.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ModelSelector
                    value={draft.modelId}
                    onChange={(modelId) => update({ modelId })}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Response style</CardTitle>
                  <CardDescription>
                    Higher temperature makes replies more creative; lower keeps them focused.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <TemperatureControl
                    value={draft.temperature}
                    onChange={(temperature) => update({ temperature })}
                  />
                </CardContent>
              </Card>
            </TabsContent>

            {/* Instructions */}
            <TabsContent value="instructions" className="flex flex-col gap-4">
              <Card>
                <CardHeader>
                  <CardTitle>System prompt</CardTitle>
                  <CardDescription>
                    Define the agent’s persona, tone, and the rules it must follow.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <PromptEditor
                    value={draft.systemPrompt}
                    onChange={(systemPrompt) => update({ systemPrompt })}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Greeting message</CardTitle>
                  <CardDescription>
                    The first message customers see when they open the chat.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Textarea
                    value={draft.greeting}
                    onChange={(event) => update({ greeting: event.target.value })}
                    rows={2}
                    maxLength={200}
                    placeholder="Hi! How can I help you today?"
                  />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Suggested questions</CardTitle>
                  <CardDescription>
                    Conversation starters shown as quick replies in the widget.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <SuggestedQuestionsEditor
                    value={draft.suggestedQuestions}
                    onChange={(suggestedQuestions) => update({ suggestedQuestions })}
                  />
                </CardContent>
              </Card>
            </TabsContent>

            {/* Knowledge */}
            <TabsContent value="knowledge" className="flex flex-col gap-4">
              <Card>
                <CardHeader>
                  <CardTitle>Knowledge sources</CardTitle>
                  <CardDescription>
                    Select the sources this agent can use to answer questions.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <KnowledgeSelector
                    selected={draft.knowledgeSourceIds}
                    onChange={(knowledgeSourceIds) => update({ knowledgeSourceIds })}
                  />
                </CardContent>
              </Card>
            </TabsContent>

            {/* Widget theme */}
            <TabsContent value="widget" className="flex flex-col gap-4">
              <Card>
                <CardHeader>
                  <CardTitle>Widget theme</CardTitle>
                  <CardDescription>
                    Customize how the chat widget looks on your site.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <WidgetThemeEditor value={draft.widget} onChange={updateWidget} />
                </CardContent>
              </Card>
            </TabsContent>

            {/* Test */}
            <TabsContent value="test" className="flex flex-col gap-4">
              <Card>
                <CardHeader>
                  <CardTitle>Test this agent</CardTitle>
                  <CardDescription>
                    Chat with the agent using its live model, prompt, and knowledge base.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {loadedId ? (
                    <TestPanel agentId={loadedId} greeting={draft.greeting} dirty={dirty} />
                  ) : (
                    <p className="text-muted-foreground text-sm">
                      Save the agent first, then come back here to test it end-to-end.
                    </p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>

        {/* Right: live preview + summary */}
        <div className="flex flex-col gap-4 lg:sticky lg:top-32 lg:self-start">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium">Preview</span>
              <Badge variant="secondary" className="gap-1.5">
                <span
                  className={cn(
                    'size-1.5 rounded-full',
                    published ? 'bg-emerald-500' : 'bg-muted-foreground/60',
                  )}
                />
                {published ? 'Live' : 'Draft'}
              </Badge>
            </div>
            <AgentPreview draft={draft} initials={initials} />
          </div>

          <Card className="py-4">
            <CardContent className="flex flex-col gap-2.5 px-4 text-sm">
              <SummaryRow label="Model" value={modelLabel} />
              <Separator />
              <SummaryRow label="Temperature" value={draft.temperature.toFixed(1)} />
              <Separator />
              <SummaryRow
                label="Knowledge"
                value={
                  draft.knowledgeSourceIds.length === 0
                    ? 'All sources'
                    : `${draft.knowledgeSourceIds.length} selected`
                }
              />
              <Separator />
              <SummaryRow
                label="Suggested questions"
                value={`${draft.suggestedQuestions.filter((q) => q.trim()).length}`}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="truncate text-right font-medium">{value}</span>
    </div>
  );
}

interface TestMessage {
  role: 'user' | 'assistant';
  text: string;
}

function TestPanel({
  agentId,
  greeting,
  dirty,
}: {
  agentId: string;
  greeting: string;
  dirty: boolean;
}) {
  const [messages, setMessages] = useState<TestMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const convRef = useRef<string | undefined>(undefined);

  const send = useCallback(async (): Promise<void> => {
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text }, { role: 'assistant', text: '' }]);
    setBusy(true);
    try {
      const res = await fetch(`/api/agents/${agentId}/test`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          message: text,
          ...(convRef.current ? { conversationId: convRef.current } : {}),
        }),
      });
      if (!res.body) throw new Error('No response stream.');
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() ?? '';
        for (const part of parts) {
          const line = part.split('\n').find((l) => l.startsWith('data:'));
          if (!line) continue;
          try {
            const evt = JSON.parse(line.slice(5).trim()) as {
              type: string;
              text?: string;
              conversationId?: string;
              message?: string;
            };
            if (evt.type === 'start' && evt.conversationId) convRef.current = evt.conversationId;
            if (evt.type === 'token' && evt.text) {
              setMessages((prev) => {
                const next = [...prev];
                next[next.length - 1] = {
                  role: 'assistant',
                  text: (next[next.length - 1]?.text ?? '') + evt.text,
                };
                return next;
              });
            }
            if (evt.type === 'error') {
              setMessages((prev) => {
                const next = [...prev];
                next[next.length - 1] = {
                  role: 'assistant',
                  text: `⚠ ${evt.message ?? 'Test failed.'}`,
                };
                return next;
              });
            }
          } catch {
            /* ignore keep-alive lines */
          }
        }
      }
    } catch (err) {
      setMessages((prev) => {
        const next = [...prev];
        next[next.length - 1] = {
          role: 'assistant',
          text: `⚠ ${err instanceof Error ? err.message : 'Test failed.'}`,
        };
        return next;
      });
    } finally {
      setBusy(false);
    }
  }, [agentId, input, busy]);

  return (
    <div className="flex flex-col gap-3">
      {dirty && (
        <p className="text-muted-foreground text-xs">
          Testing uses the <span className="font-medium">saved</span> version. Save to test your
          latest changes.
        </p>
      )}
      <div className="bg-muted/30 flex max-h-80 min-h-40 flex-col gap-3 overflow-y-auto rounded-lg border p-3">
        <div className="flex justify-start">
          <span className="bg-background max-w-[85%] rounded-2xl rounded-tl-sm border px-3 py-2 text-sm">
            {greeting || 'Hi! How can I help you today?'}
          </span>
        </div>
        {messages.map((m, i) => (
          <div key={i} className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}>
            <span
              className={cn(
                'max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm',
                m.role === 'user'
                  ? 'bg-primary text-primary-foreground rounded-tr-sm'
                  : 'bg-background rounded-tl-sm border',
              )}
            >
              {m.text || (busy ? <Loader2 className="size-4 animate-spin" /> : '')}
            </span>
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
          placeholder="Ask the agent something…"
          disabled={busy}
        />
        <Button onClick={() => void send()} disabled={busy || !input.trim()}>
          {busy ? <Loader2 className="animate-spin" /> : <Send />}
        </Button>
      </div>
    </div>
  );
}
