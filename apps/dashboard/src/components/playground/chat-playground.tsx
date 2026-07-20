'use client';

import {
  Badge,
  Button,
  Card,
  CardContent,
  cn,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Input,
  ScrollArea,
  Slider,
  Switch,
  Textarea,
} from '@chatbot-pro/ui';
import {
  ArrowUp,
  Bot,
  ChevronDown,
  Code2,
  Cpu,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  MoreHorizontal,
  Plus,
  Search,
  Settings2,
  ShoppingBag,
  Sparkles,
  Square,
  Trash2,
  User,
  WifiOff,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { MarkdownMessage } from './markdown-message';
import { useChat, type UiCitation, type UiDiagnostics, type UiMessage } from './use-chat';

interface ModelInfo {
  id: string;
  label: string;
  provider: string;
  contextWindow: number;
  description: string;
  available: boolean;
}

interface ConversationSummary {
  id: string;
  title: string | null;
  state: string;
  messageCount: number;
  lastMessageAt: string | null;
  createdAt: string;
}

interface Settings {
  systemPrompt: string;
  temperature: number;
  topK: number;
  rerank: boolean;
  similarityThreshold: number;
}

const DEFAULT_SETTINGS: Settings = {
  systemPrompt: '',
  temperature: 0.3,
  topK: 5,
  rerank: true,
  similarityThreshold: 0.2,
};

const EXAMPLE_PROMPTS = [
  'What financing options are available?',
  'How do I schedule a viewing?',
  'What is your return policy?',
];

function fmtCost(value: number): string {
  return value >= 0.01 ? `$${value.toFixed(3)}` : `$${value.toFixed(5)}`;
}

function relativeTime(iso: string | null): string {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export function ChatPlayground() {
  const { messages, conversationId, streaming, error, send, stop, reset, loadConversation } =
    useChat();

  const [models, setModels] = useState<ModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [offline, setOffline] = useState(false);
  const [developer, setDeveloper] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [input, setInput] = useState('');

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [convSearch, setConvSearch] = useState('');

  const scrollAnchor = useRef<HTMLDivElement>(null);

  // ── Bootstrap models + conversations ────────────────────────────────
  useEffect(() => {
    void fetch('/api/chat/models')
      .then((res) => res.json())
      .then((data: { models: ModelInfo[]; defaultModel: string; offline: boolean }) => {
        setModels(data.models);
        setOffline(data.offline);
        setSelectedModel((current) => current || data.defaultModel);
      })
      .catch(() => undefined);
  }, []);

  const refreshConversations = useCallback(async () => {
    try {
      const res = await fetch('/api/chat/conversations');
      const data = (await res.json()) as { conversations?: ConversationSummary[] };
      setConversations(data.conversations ?? []);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    void refreshConversations();
  }, [refreshConversations]);

  // Refresh the list when a turn finishes (new conversation / title / rollups).
  useEffect(() => {
    if (!streaming) void refreshConversations();
  }, [streaming, refreshConversations]);

  // Debounced conversation search.
  useEffect(() => {
    const term = convSearch.trim();
    const timer = setTimeout(() => {
      if (term === '') {
        void refreshConversations();
        return;
      }
      void fetch(`/api/chat/conversations?q=${encodeURIComponent(term)}`)
        .then((res) => res.json())
        .then((data: { results?: { conversation: ConversationSummary }[] }) => {
          setConversations((data.results ?? []).map((entry) => entry.conversation));
        })
        .catch(() => undefined);
    }, 250);
    return () => clearTimeout(timer);
  }, [convSearch, refreshConversations]);

  // Auto-scroll to the newest content.
  useEffect(() => {
    scrollAnchor.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages]);

  function submit(value?: string) {
    const text = (value ?? input).trim();
    if (text === '' || streaming) return;
    setInput('');
    void send(text, { model: selectedModel, developer, settings });
  }

  async function deleteConversation(id: string) {
    await fetch(`/api/chat/conversations/${id}`, { method: 'DELETE' });
    if (id === conversationId) reset();
    void refreshConversations();
  }

  async function clearActive() {
    if (!conversationId) return;
    await fetch(`/api/chat/conversations/${conversationId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'clear' }),
    });
    void loadConversation(conversationId);
  }

  const activeModel = models.find((model) => model.id === selectedModel);

  return (
    <div className="flex h-[calc(100vh-8.5rem)] gap-4">
      {/* Conversation sidebar */}
      <aside className="hidden w-72 shrink-0 flex-col gap-3 lg:flex">
        <Button onClick={() => reset()} className="w-full gap-2">
          <Plus className="size-4" /> New chat
        </Button>
        <div className="relative">
          <Search className="text-muted-foreground pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2" />
          <Input
            value={convSearch}
            onChange={(event) => setConvSearch(event.target.value)}
            placeholder="Search conversations…"
            className="h-9 pl-8 text-sm"
          />
        </div>
        <ScrollArea className="-mr-2 flex-1 pr-2">
          <div className="flex flex-col gap-1">
            {conversations.length === 0 && (
              <p className="text-muted-foreground px-1 py-6 text-center text-xs">
                No conversations yet.
              </p>
            )}
            {conversations.map((conversation) => (
              <button
                key={conversation.id}
                type="button"
                onClick={() => void loadConversation(conversation.id)}
                className={cn(
                  'hover:bg-accent group flex flex-col gap-0.5 rounded-lg px-2.5 py-2 text-left transition-colors',
                  conversation.id === conversationId && 'bg-accent',
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium">
                    {conversation.title ?? 'Untitled'}
                  </span>
                  <span
                    role="button"
                    tabIndex={-1}
                    onClick={(event) => {
                      event.stopPropagation();
                      void deleteConversation(conversation.id);
                    }}
                    className="text-muted-foreground hover:text-destructive shrink-0 opacity-0 transition group-hover:opacity-100"
                  >
                    <Trash2 className="size-3.5" />
                  </span>
                </span>
                <span className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
                  {conversation.messageCount} msgs ·{' '}
                  {relativeTime(conversation.lastMessageAt ?? conversation.createdAt)}
                </span>
              </button>
            ))}
          </div>
        </ScrollArea>
      </aside>

      {/* Main chat column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <div className="flex items-center gap-2">
            <ModelPicker models={models} selected={selectedModel} onSelect={setSelectedModel} />
            {offline && (
              <Badge variant="outline" className="gap-1 text-amber-600 dark:text-amber-400">
                <WifiOff className="size-3" /> Offline (grounded)
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs font-medium">
              <Switch
                checked={developer}
                onCheckedChange={setDeveloper}
                aria-label="Developer mode"
              />
              <Code2 className="size-3.5" /> Developer
            </label>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowSettings((open) => !open)}
              className="gap-1.5"
            >
              <Settings2 className="size-3.5" /> Settings
            </Button>
            {conversationId && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" className="size-8">
                    <MoreHorizontal className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Conversation</DropdownMenuLabel>
                  <DropdownMenuItem asChild>
                    <a href={`/api/chat/conversations/${conversationId}/export?format=md`}>
                      <FileText className="size-4" /> Export Markdown
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <a href={`/api/chat/conversations/${conversationId}/export?format=json`}>
                      <Download className="size-4" /> Export JSON
                    </a>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => void clearActive()}>
                    <Trash2 className="size-4" /> Clear messages
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => void deleteConversation(conversationId)}
                    className="text-destructive focus:text-destructive"
                  >
                    <Trash2 className="size-4" /> Delete conversation
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </div>

        {showSettings && <SettingsPanel settings={settings} onChange={setSettings} />}

        {/* Messages */}
        <Card className="flex min-h-0 flex-1 flex-col gap-0 overflow-hidden py-0">
          <ScrollArea className="flex-1">
            <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 p-4 sm:p-6">
              {messages.length === 0 ? (
                <EmptyState model={activeModel} onExample={(prompt) => submit(prompt)} />
              ) : (
                messages.map((message) => (
                  <MessageBubble key={message.id} message={message} developer={developer} />
                ))
              )}
              <div ref={scrollAnchor} />
            </div>
          </ScrollArea>

          {/* Composer */}
          <div className="border-t p-3 sm:p-4">
            <div className="mx-auto w-full max-w-3xl">
              <div className="flex items-end gap-2">
                <Textarea
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      submit();
                    }
                  }}
                  placeholder="Ask anything about your knowledge base…"
                  rows={1}
                  className="max-h-40 min-h-11 flex-1 resize-none"
                />
                {streaming ? (
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={stop}
                    className="size-11 shrink-0"
                    aria-label="Stop"
                  >
                    <Square className="size-4 fill-current" />
                  </Button>
                ) : (
                  <Button
                    size="icon"
                    onClick={() => submit()}
                    disabled={input.trim() === ''}
                    className="size-11 shrink-0"
                    aria-label="Send"
                  >
                    <ArrowUp className="size-5" />
                  </Button>
                )}
              </div>
            </div>
            {error && <p className="text-destructive mx-auto mt-2 max-w-3xl text-xs">{error}</p>}
          </div>
        </Card>
      </div>
    </div>
  );
}

function ModelPicker({
  models,
  selected,
  onSelect,
}: {
  models: ModelInfo[];
  selected: string;
  onSelect: (id: string) => void;
}) {
  const active = models.find((model) => model.id === selected);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <Cpu className="size-3.5" />
          <span className="max-w-40 truncate">{active?.label ?? selected ?? 'Model'}</span>
          <ChevronDown className="text-muted-foreground size-3.5" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuLabel>Model</DropdownMenuLabel>
        {models.map((model) => (
          <DropdownMenuItem
            key={model.id}
            onClick={() => onSelect(model.id)}
            className="flex flex-col items-start gap-0.5"
          >
            <span className="flex w-full items-center justify-between">
              <span className="font-medium">{model.label}</span>
              {!model.available && (
                <span className="text-muted-foreground text-[10px]">no key · offline</span>
              )}
            </span>
            <span className="text-muted-foreground text-[11px]">{model.description}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SettingsPanel({
  settings,
  onChange,
}: {
  settings: Settings;
  onChange: (next: Settings) => void;
}) {
  return (
    <Card className="mb-3 gap-0 py-0">
      <CardContent className="grid grid-cols-1 gap-5 p-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 sm:col-span-2">
          <span className="text-xs font-medium">Agent instructions (system prompt)</span>
          <Textarea
            value={settings.systemPrompt}
            onChange={(event) => onChange({ ...settings, systemPrompt: event.target.value })}
            placeholder="You are a friendly support assistant for…"
            rows={2}
            className="resize-none text-sm"
          />
        </label>
        <SliderRow
          label="Temperature"
          value={settings.temperature}
          min={0}
          max={1}
          step={0.05}
          onChange={(value) => onChange({ ...settings, temperature: value })}
        />
        <SliderRow
          label="Top K (retrieved)"
          value={settings.topK}
          min={1}
          max={20}
          step={1}
          onChange={(value) => onChange({ ...settings, topK: value })}
        />
        <SliderRow
          label="Min similarity"
          value={settings.similarityThreshold}
          min={0}
          max={1}
          step={0.05}
          onChange={(value) => onChange({ ...settings, similarityThreshold: value })}
        />
        <label className="flex items-center gap-2 text-sm">
          <Switch
            checked={settings.rerank}
            onCheckedChange={(value) => onChange({ ...settings, rerank: value })}
            aria-label="Re-ranking"
          />
          <span className="font-medium">Re-ranking</span>
        </label>
      </CardContent>
    </Card>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between text-xs font-medium">
        <span>{label}</span>
        <span className="text-muted-foreground font-mono tabular-nums">
          {step < 1 ? value.toFixed(2) : value}
        </span>
      </div>
      <Slider value={value} min={min} max={max} step={step} onValueChange={onChange} />
    </div>
  );
}

function EmptyState({
  model,
  onExample,
}: {
  model?: ModelInfo | undefined;
  onExample: (prompt: string) => void;
}) {
  return (
    <div className="flex flex-col items-center gap-4 py-16 text-center">
      <span className="bg-primary/10 text-primary flex size-12 items-center justify-center rounded-2xl">
        <Sparkles className="size-6" />
      </span>
      <div className="space-y-1">
        <p className="text-lg font-semibold">AI Playground</p>
        <p className="text-muted-foreground text-sm">
          Ask a question and the assistant will answer from your knowledge base
          {model ? `, using ${model.label}` : ''}.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {EXAMPLE_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => onExample(prompt)}
            className="border-border/70 text-muted-foreground hover:text-foreground hover:bg-accent rounded-full border px-3 py-1.5 text-xs transition-colors"
          >
            {prompt}
          </button>
        ))}
      </div>
    </div>
  );
}

function MessageBubble({ message, developer }: { message: UiMessage; developer: boolean }) {
  const isUser = message.role === 'user';
  return (
    <div className={cn('flex gap-3', isUser && 'flex-row-reverse')}>
      <span
        className={cn(
          'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full',
          isUser ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
        )}
      >
        {isUser ? <User className="size-4" /> : <Bot className="size-4" />}
      </span>
      <div className={cn('flex min-w-0 flex-col gap-2', isUser ? 'items-end' : 'items-start')}>
        <div
          className={cn(
            'max-w-full rounded-2xl px-4 py-2.5',
            isUser ? 'bg-primary text-primary-foreground' : 'bg-muted/60 border',
            message.error && 'border-destructive/40 bg-destructive/5',
          )}
        >
          {message.pending && message.content === '' ? (
            <span className="text-muted-foreground flex items-center gap-2 text-sm">
              <Loader2 className="size-3.5 animate-spin" /> Searching knowledge base…
            </span>
          ) : isUser ? (
            <p className="whitespace-pre-wrap text-sm">{message.content}</p>
          ) : (
            <div className="min-w-0">
              <MarkdownMessage content={message.content} />
              {message.streaming && (
                <span className="bg-foreground/70 ml-0.5 inline-block h-4 w-1.5 animate-pulse align-text-bottom" />
              )}
            </div>
          )}
        </div>

        {!isUser && message.citations && message.citations.length > 0 && (
          <>
            <ProductCards citations={message.citations} />
            <Citations citations={message.citations} />
          </>
        )}

        {!isUser && message.diagnostics && !message.streaming && (
          <MessageMeta diagnostics={message.diagnostics} developer={developer} />
        )}
      </div>
    </div>
  );
}

/**
 * Product cards for answers grounded in pages that carried product details.
 * The image/name/price/link all come from the Knowledge Base (captured while
 * training on the website) — never from a manual upload.
 */
function ProductCards({ citations }: { citations: UiCitation[] }) {
  const seen = new Set<string>();
  const products = citations
    .map((citation) => citation.media?.product)
    .filter((product): product is NonNullable<typeof product> => {
      if (!product?.name) return false;
      if (seen.has(product.url)) return false;
      seen.add(product.url);
      return true;
    })
    .slice(0, 3);

  if (products.length === 0) return null;

  return (
    <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
      {products.map((product) => (
        <a
          key={product.url}
          href={product.url}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:border-primary/50 hover:bg-accent/40 flex gap-3 rounded-xl border p-2.5 transition-colors"
        >
          {product.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.image}
              alt=""
              className="bg-muted size-16 shrink-0 rounded-lg border object-cover"
              onError={(event) => (event.currentTarget.style.display = 'none')}
            />
          ) : (
            <span className="bg-muted flex size-16 shrink-0 items-center justify-center rounded-lg border">
              <ShoppingBag className="text-muted-foreground size-5" />
            </span>
          )}
          <span className="flex min-w-0 flex-1 flex-col justify-center gap-0.5">
            <span className="truncate text-sm font-semibold">{product.name}</span>
            {product.description && (
              <span className="text-muted-foreground line-clamp-2 text-xs">
                {product.description}
              </span>
            )}
            <span className="flex items-center gap-2">
              {product.price && (
                <span className="text-primary text-sm font-semibold">{product.price}</span>
              )}
              <span className="text-muted-foreground inline-flex items-center gap-0.5 text-[11px]">
                View <ExternalLink className="size-3" />
              </span>
            </span>
          </span>
        </a>
      ))}
    </div>
  );
}

function Citations({ citations }: { citations: UiCitation[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {citations.map((citation, index) => {
        const label = citation.title ?? citation.url ?? citation.documentId;
        const inner = (
          <span className="flex items-center gap-1.5">
            <span className="bg-background flex size-4 items-center justify-center rounded text-[10px] font-semibold tabular-nums">
              {index + 1}
            </span>
            <span className="max-w-44 truncate">{label}</span>
          </span>
        );
        return citation.url ? (
          <a
            key={citation.chunkId}
            href={citation.url}
            target="_blank"
            rel="noopener noreferrer"
            className="border-border bg-muted/30 hover:bg-accent flex items-center rounded-full border px-2 py-1 text-[11px] transition-colors"
          >
            {inner}
          </a>
        ) : (
          <span
            key={citation.chunkId}
            className="border-border flex items-center rounded-full border px-2 py-1 text-[11px]"
          >
            {inner}
          </span>
        );
      })}
    </div>
  );
}

function MessageMeta({
  diagnostics,
  developer,
}: {
  diagnostics: UiDiagnostics;
  developer: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex w-full flex-col gap-1.5">
      <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]">
        <span className="font-mono">{diagnostics.model}</span>
        <span>{diagnostics.tokens.totalTokens} tok</span>
        <span>{fmtCost(diagnostics.cost.totalCostUsd)}</span>
        <span>{diagnostics.timeline.totalMs} ms</span>
        {diagnostics.offline && <span className="text-amber-600 dark:text-amber-400">offline</span>}
        {developer && (
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="hover:text-foreground flex items-center gap-1"
          >
            <Code2 className="size-3" /> {open ? 'Hide' : 'Show'} diagnostics
          </button>
        )}
      </div>
      {developer && open && <DeveloperPanel diagnostics={diagnostics} />}
    </div>
  );
}

function DeveloperPanel({ diagnostics }: { diagnostics: UiDiagnostics }) {
  const stats: [string, string][] = [
    ['Provider', diagnostics.provider],
    ['Model', diagnostics.model],
    ['Finish reason', diagnostics.finishReason],
    ['Prompt version', diagnostics.promptVersion],
    ['Prompt hash', diagnostics.promptHash],
    ['Confident', String(diagnostics.retrieval.confident)],
    ['Top score', diagnostics.retrieval.topScore.toFixed(4)],
    ['Reranked', diagnostics.retrieval.reranked ? diagnostics.retrieval.rerankProvider : 'off'],
    ['Cached', String(diagnostics.retrieval.cached)],
    ['Input tokens', String(diagnostics.tokens.inputTokens)],
    ['Output tokens', String(diagnostics.tokens.outputTokens)],
    ['Context tokens', String(diagnostics.tokens.contextTokens)],
    ['History tokens', String(diagnostics.tokens.historyTokens)],
    ['Cost', fmtCost(diagnostics.cost.totalCostUsd)],
    ['Retrieval', `${diagnostics.timeline.retrievalMs} ms`],
    ['First token', `${diagnostics.timeline.firstTokenMs} ms`],
    ['Generation', `${diagnostics.timeline.generationMs} ms`],
    ['Total', `${diagnostics.timeline.totalMs} ms`],
  ];

  return (
    <Card className="mt-1 gap-0 border-dashed py-0">
      <CardContent className="flex flex-col gap-3 p-3">
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 font-mono text-[11px] sm:grid-cols-3">
          {stats.map(([label, value]) => (
            <div key={label} className="flex flex-col">
              <span className="text-muted-foreground text-[9px] uppercase tracking-wide">
                {label}
              </span>
              <span className="truncate tabular-nums">{value}</span>
            </div>
          ))}
        </div>

        {diagnostics.retrieval.results.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-muted-foreground text-[10px] font-medium uppercase">
              Retrieved chunks
            </span>
            {diagnostics.retrieval.results.map((chunk) => (
              <div key={chunk.chunkId} className="rounded-md border p-2 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">
                    #{chunk.rank} {chunk.title ?? 'Untitled'}
                  </span>
                  <span className="font-mono tabular-nums">{chunk.score.toFixed(3)}</span>
                </div>
                <div className="text-muted-foreground mt-1 flex flex-wrap gap-x-3 font-mono">
                  <span>v:{chunk.vectorScore?.toFixed(3) ?? '—'}</span>
                  <span>k:{chunk.keywordScore?.toFixed(3) ?? '—'}</span>
                  <span>h:{chunk.hybridScore.toFixed(3)}</span>
                  <span>r:{chunk.rerankScore?.toFixed(3) ?? '—'}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {diagnostics.systemPrompt && (
          <div className="flex flex-col gap-1">
            <span className="text-muted-foreground text-[10px] font-medium uppercase">
              Final system prompt
            </span>
            <pre className="bg-muted/50 max-h-56 overflow-auto whitespace-pre-wrap rounded-md border p-2 text-[10px] leading-relaxed">
              {diagnostics.systemPrompt}
            </pre>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
