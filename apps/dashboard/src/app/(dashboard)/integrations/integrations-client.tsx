'use client';

import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  ScrollArea,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Skeleton,
  Switch,
} from '@chatbot-pro/ui';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Globe,
  KeyRound,
  Loader2,
  RefreshCw,
  Send,
  ShoppingBag,
  Trash2,
  Webhook,
  X,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

type Provider = 'shopify' | 'website' | 'webhook' | 'mcp';
type Status = 'connected' | 'disconnected' | 'error';

interface IntegrationView {
  provider: Provider;
  name: string;
  category: string;
  description: string;
  configurable: boolean;
  managedHref: string | null;
  status: Status;
  connected: boolean;
  summary: string;
  lastEventAt: string | null;
  config: Record<string, unknown> | null;
  detail: Record<string, unknown>;
}
interface EventView {
  id: string;
  type: string;
  status: 'success' | 'failed' | 'info';
  message: string | null;
  createdAt: string;
}

const ICONS: Record<Provider, LucideIcon> = {
  shopify: ShoppingBag,
  website: Globe,
  webhook: Webhook,
  mcp: KeyRound,
};

const WEBHOOK_EVENTS: { id: string; label: string }[] = [
  { id: 'conversation.created', label: 'Conversation started' },
  { id: 'conversation.resolved', label: 'Conversation resolved' },
  { id: 'website.indexed', label: 'Website fetch finished' },
  { id: 'sync.completed', label: 'Catalog sync finished' },
];

function fmt(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StatusBadge({ status }: { status: Status }) {
  if (status === 'connected') {
    return (
      <Badge variant="success">
        <Check className="size-3" /> Connected
      </Badge>
    );
  }
  if (status === 'error') {
    return (
      <Badge variant="destructive">
        <AlertTriangle className="size-3" /> Error
      </Badge>
    );
  }
  return <Badge variant="outline">Not connected</Badge>;
}

export function IntegrationsClient() {
  const [items, setItems] = useState<IntegrationView[] | null>(null);
  const [open, setOpen] = useState<Provider | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/integrations', { cache: 'no-store' });
    if (res.ok) setItems(((await res.json()) as { integrations: IntegrationView[] }).integrations);
    else setItems([]);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  if (!items) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-44 w-full" />
        ))}
      </div>
    );
  }

  const connectedCount = items.filter((i) => i.connected).length;
  const active = items.find((i) => i.provider === open) ?? null;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm">
        {connectedCount} of {items.length} connected. Every status below is live — no placeholders.
      </p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((it) => {
          const Icon = ICONS[it.provider];
          return (
            <Card
              key={it.provider}
              className="flex flex-col gap-4 p-5 transition-shadow hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <div className="bg-muted text-foreground flex size-11 items-center justify-center rounded-xl">
                  <Icon className="size-5" />
                </div>
                <StatusBadge status={it.status} />
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold">{it.name}</h3>
                  <Badge variant="secondary" className="text-[10px]">
                    {it.category}
                  </Badge>
                </div>
                <p className="text-muted-foreground text-xs">{it.description}</p>
              </div>
              <p className="text-muted-foreground mt-auto truncate text-xs" title={it.summary}>
                {it.summary}
              </p>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => setOpen(it.provider)}
              >
                {it.configurable ? 'Configure' : 'Manage'}
              </Button>
            </Card>
          );
        })}
      </div>

      <Sheet open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {active ? (
            <IntegrationDetail key={active.provider} provider={active.provider} onChanged={load} />
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function IntegrationDetail({ provider, onChanged }: { provider: Provider; onChanged: () => void }) {
  const [data, setData] = useState<{ integration: IntegrationView; events: EventView[] } | null>(
    null,
  );

  const reload = useCallback(async () => {
    const res = await fetch(`/api/integrations/${provider}`, { cache: 'no-store' });
    if (res.ok)
      setData((await res.json()) as { integration: IntegrationView; events: EventView[] });
  }, [provider]);
  useEffect(() => {
    void reload();
  }, [reload]);

  const refresh = useCallback(async () => {
    await reload();
    onChanged();
  }, [reload, onChanged]);

  if (!data) {
    return (
      <div className="flex flex-col gap-4 pt-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  const { integration, events } = data;
  const Icon = ICONS[provider];

  return (
    <div className="flex flex-col gap-6">
      <SheetHeader className="px-0">
        <div className="flex items-center gap-3">
          <div className="bg-muted flex size-10 items-center justify-center rounded-lg">
            <Icon className="size-5" />
          </div>
          <div>
            <SheetTitle>{integration.name}</SheetTitle>
            <SheetDescription>{integration.category}</SheetDescription>
          </div>
          <div className="ml-auto">
            <StatusBadge status={integration.status} />
          </div>
        </div>
      </SheetHeader>

      {provider === 'webhook' ? (
        <WebhookConfig integration={integration} onChanged={refresh} />
      ) : provider === 'shopify' ? (
        <ShopifyPanel integration={integration} onChanged={refresh} />
      ) : (
        <LinkedPanel integration={integration} />
      )}

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-semibold">Activity log</h4>
          <Button variant="ghost" size="icon" title="Refresh" onClick={() => void reload()}>
            <RefreshCw className="size-4" />
          </Button>
        </div>
        {events.length === 0 ? (
          <p className="text-muted-foreground rounded-lg border border-dashed p-4 text-center text-xs">
            No activity yet.
          </p>
        ) : (
          <ScrollArea className="max-h-72 rounded-lg border">
            <ul className="divide-y">
              {events.map((e) => (
                <li key={e.id} className="flex items-start gap-2 p-3 text-xs">
                  <span className="mt-0.5">
                    {e.status === 'success' ? (
                      <Check className="size-3.5 text-emerald-500" />
                    ) : e.status === 'failed' ? (
                      <X className="size-3.5 text-red-500" />
                    ) : (
                      <span className="bg-muted-foreground/50 block size-2 rounded-full" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{e.message ?? e.type}</p>
                    <p className="text-muted-foreground">{fmt(e.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </ScrollArea>
        )}
      </div>
    </div>
  );
}

function WebhookConfig({
  integration,
  onChanged,
}: {
  integration: IntegrationView;
  onChanged: () => void;
}) {
  const cfg = integration.config as { url?: string; events?: string[]; hasSecret?: boolean } | null;
  const [url, setUrl] = useState(cfg?.url ?? '');
  const [events, setEvents] = useState<Set<string>>(
    new Set(cfg?.events ?? WEBHOOK_EVENTS.map((e) => e.id)),
  );
  const [busy, setBusy] = useState<null | 'save' | 'test' | 'rotate' | 'disconnect'>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const toggle = (id: string): void =>
    setEvents((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const save = async (rotateSecret = false): Promise<void> => {
    setBusy(rotateSecret ? 'rotate' : 'save');
    setMsg(null);
    const res = await fetch(`/api/integrations/webhook`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url, events: [...events], rotateSecret }),
    });
    const d = (await res.json().catch(() => ({}))) as { error?: string; secret?: string };
    if (res.ok) {
      if (d.secret) setSecret(d.secret);
      setMsg({ ok: true, text: rotateSecret ? 'Signing secret rotated.' : 'Webhook saved.' });
      onChanged();
    } else {
      setMsg({ ok: false, text: d.error ?? 'Failed to save.' });
    }
    setBusy(null);
  };

  const test = async (): Promise<void> => {
    setBusy('test');
    setMsg(null);
    const res = await fetch(`/api/integrations/webhook`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'test' }),
    });
    const d = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      httpStatus?: number;
      ms?: number;
      error?: string;
    };
    setMsg(
      res.ok && d.ok
        ? { ok: true, text: `Test delivered — HTTP ${d.httpStatus} in ${d.ms}ms.` }
        : { ok: false, text: `Test failed: ${d.error ?? `HTTP ${d.httpStatus}`}` },
    );
    setBusy(null);
    onChanged();
  };

  const disconnect = async (): Promise<void> => {
    setBusy('disconnect');
    await fetch(`/api/integrations/webhook`, { method: 'DELETE' });
    setBusy(null);
    onChanged();
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm">{integration.description}</p>

      <div className="grid gap-1.5">
        <Label htmlFor="wh-url">Endpoint URL</Label>
        <Input
          id="wh-url"
          placeholder="https://api.yourapp.com/webhooks/chatbotpro"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
      </div>

      <div className="grid gap-2">
        <Label>Events</Label>
        {WEBHOOK_EVENTS.map((e) => (
          <div key={e.id} className="flex items-center justify-between rounded-lg border p-2.5">
            <span className="text-sm">{e.label}</span>
            <Switch checked={events.has(e.id)} onCheckedChange={() => toggle(e.id)} />
          </div>
        ))}
      </div>

      {secret ? (
        <div className="flex flex-col gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3">
          <span className="text-xs font-medium">Signing secret — copy it now, shown once</span>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate text-xs">{secret}</code>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => void navigator.clipboard.writeText(secret)}
            >
              <Copy className="size-4" />
            </Button>
          </div>
          <p className="text-muted-foreground text-xs">
            We sign every request with <code>x-chatbotpro-signature: sha256=…</code> (HMAC-SHA256 of
            the body).
          </p>
        </div>
      ) : cfg?.hasSecret ? (
        <p className="text-muted-foreground text-xs">
          A signing secret is set. Requests include an <code>x-chatbotpro-signature</code> header.
        </p>
      ) : null}

      {msg ? (
        <p
          className={`text-sm ${msg.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}
        >
          {msg.text}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void save(false)} disabled={busy !== null || !url}>
          {busy === 'save' ? <Loader2 className="animate-spin" /> : <Check />}
          {integration.connected ? 'Update' : 'Connect'}
        </Button>
        {integration.connected ? (
          <>
            <Button variant="outline" onClick={() => void test()} disabled={busy !== null}>
              {busy === 'test' ? <Loader2 className="animate-spin" /> : <Send />} Send test
            </Button>
            <Button variant="outline" onClick={() => void save(true)} disabled={busy !== null}>
              {busy === 'rotate' ? <Loader2 className="animate-spin" /> : <RefreshCw />} Rotate
              secret
            </Button>
            <Button
              variant="ghost"
              className="text-red-600"
              onClick={() => void disconnect()}
              disabled={busy !== null}
            >
              {busy === 'disconnect' ? <Loader2 className="animate-spin" /> : <Trash2 />} Disconnect
            </Button>
          </>
        ) : null}
      </div>
    </div>
  );
}

function ShopifyPanel({
  integration,
  onChanged,
}: {
  integration: IntegrationView;
  onChanged: () => void;
}) {
  const cfg = integration.config as {
    domain?: string;
    plan?: string | null;
    currency?: string | null;
    country?: string | null;
  } | null;
  const [busy, setBusy] = useState<null | 'sync' | 'toggle'>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const action = async (act: 'sync' | 'reconnect'): Promise<void> => {
    setBusy(act === 'sync' ? 'sync' : 'toggle');
    setMsg(null);
    const res = await fetch(`/api/integrations/shopify`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: act }),
    });
    const d = (await res.json().catch(() => ({}))) as { error?: string };
    setMsg(
      res.ok
        ? { ok: true, text: act === 'sync' ? 'Catalog sync started.' : 'Store reconnected.' }
        : { ok: false, text: d.error ?? 'Action failed.' },
    );
    setBusy(null);
    onChanged();
  };

  const disconnect = async (): Promise<void> => {
    setBusy('toggle');
    await fetch(`/api/integrations/shopify`, { method: 'DELETE' });
    setBusy(null);
    onChanged();
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm">{integration.description}</p>
      {cfg ? (
        <dl className="grid grid-cols-2 gap-2 rounded-lg border p-3 text-sm">
          <dt className="text-muted-foreground">Domain</dt>
          <dd className="truncate text-right">{cfg.domain}</dd>
          <dt className="text-muted-foreground">Plan</dt>
          <dd className="text-right">{cfg.plan ?? '—'}</dd>
          <dt className="text-muted-foreground">Currency</dt>
          <dd className="text-right">{cfg.currency ?? '—'}</dd>
          <dt className="text-muted-foreground">Country</dt>
          <dd className="text-right">{cfg.country ?? '—'}</dd>
        </dl>
      ) : null}

      {msg ? (
        <p
          className={`text-sm ${msg.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}
        >
          {msg.text}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {integration.connected ? (
          <>
            <Button onClick={() => void action('sync')} disabled={busy !== null}>
              {busy === 'sync' ? <Loader2 className="animate-spin" /> : <RefreshCw />} Sync catalog
              now
            </Button>
            <Button variant="outline" asChild>
              <Link href="/knowledge-base/shopify">
                Open sync page <ExternalLink className="size-4" />
              </Link>
            </Button>
            <Button
              variant="ghost"
              className="text-red-600"
              onClick={() => void disconnect()}
              disabled={busy !== null}
            >
              {busy === 'toggle' ? <Loader2 className="animate-spin" /> : <Trash2 />} Disconnect
            </Button>
          </>
        ) : (
          <Button onClick={() => void action('reconnect')} disabled={busy !== null}>
            {busy === 'toggle' ? <Loader2 className="animate-spin" /> : <Check />} Reconnect store
          </Button>
        )}
      </div>
    </div>
  );
}

function LinkedPanel({ integration }: { integration: IntegrationView }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted-foreground text-sm">{integration.description}</p>
      <div className="rounded-lg border p-3 text-sm">{integration.summary}</div>
      {integration.managedHref ? (
        <Button asChild className="w-fit">
          <Link href={integration.managedHref as never}>
            {integration.provider === 'mcp' ? 'Manage API keys' : 'Open Knowledge Base'}
            <ExternalLink className="size-4" />
          </Link>
        </Button>
      ) : null}
    </div>
  );
}
