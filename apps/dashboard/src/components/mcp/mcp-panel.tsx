'use client';

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
} from '@chatbot-pro/ui';
import { Check, Copy, KeyRound, Loader2, Plug, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';

import { useMcpKeys } from './use-mcp-keys';

const TOOLS = [
  { name: 'knowledge_search', desc: 'Search the knowledge base for relevant passages.' },
  { name: 'product_search', desc: 'Search synced Shopify products.' },
  { name: 'conversation_search', desc: 'Search past customer conversations.' },
  { name: 'agent_search', desc: "Describe the store's assistant + knowledge coverage." },
];

export function McpPanel() {
  const { keys, loading, created, busy, create, revoke, clearCreated } = useMcpKeys();
  const [name, setName] = useState('');
  const [origin, setOrigin] = useState('');
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  function copy(text: string, id: string) {
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(id);
      window.setTimeout(() => setCopied(null), 1500);
    });
  }

  const endpoint = `${origin || 'https://your-app.example.com'}/api/mcp`;
  const activeKeys = keys.filter((key) => !key.revoked);

  return (
    <div className="flex flex-col gap-5">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Plug className="size-4" /> MCP endpoint
          </CardTitle>
          <CardDescription>
            Connect any MCP client (Claude, IDEs, agents) to your store&apos;s knowledge over the
            Model Context Protocol.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <code className="bg-muted flex-1 overflow-x-auto rounded-md border px-2.5 py-2 font-mono text-xs">
              {endpoint}
            </code>
            <Button
              variant="outline"
              size="sm"
              onClick={() => copy(endpoint, 'endpoint')}
              className="gap-1.5"
            >
              {copied === 'endpoint' ? (
                <Check className="size-3.5" />
              ) : (
                <Copy className="size-3.5" />
              )}
            </Button>
          </div>
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium">Available tools</span>
            {TOOLS.map((tool) => (
              <div key={tool.name} className="flex items-baseline gap-2 text-sm">
                <code className="text-primary font-mono text-xs">{tool.name}</code>
                <span className="text-muted-foreground text-xs">{tool.desc}</span>
              </div>
            ))}
            <span className="text-muted-foreground mt-1 text-xs">
              Plus resources (<code className="font-mono">knowledge://</code>,{' '}
              <code className="font-mono">chatbot://</code>) and prompts (
              <code className="font-mono">answer_from_knowledge</code>,{' '}
              <code className="font-mono">summarize_conversation</code>).
            </span>
          </div>
          <pre className="bg-muted overflow-x-auto rounded-lg border p-3 font-mono text-[11px] leading-relaxed">
            {`{
  "mcpServers": {
    "chatbot-pro": {
      "url": "${endpoint}",
      "headers": { "Authorization": "Bearer YOUR_API_KEY" }
    }
  }
}`}
          </pre>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <KeyRound className="size-4" /> API keys
          </CardTitle>
          <CardDescription>
            Keys authenticate MCP requests. Shown once — store them securely.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {created && (
            <div className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-3">
              <p className="mb-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                New key — copy it now, you won&apos;t see it again:
              </p>
              <div className="flex items-center gap-2">
                <code className="bg-background flex-1 overflow-x-auto rounded border px-2 py-1.5 font-mono text-xs">
                  {created}
                </code>
                <Button variant="outline" size="sm" onClick={() => copy(created, 'new')}>
                  {copied === 'new' ? (
                    <Check className="size-3.5" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                </Button>
                <Button variant="ghost" size="sm" onClick={clearCreated}>
                  Done
                </Button>
              </div>
            </div>
          )}

          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (name.trim() === '' || busy) return;
              void create(name.trim());
              setName('');
            }}
            className="flex gap-2"
          >
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Key name (e.g. Claude Desktop)"
              maxLength={80}
            />
            <Button type="submit" disabled={busy || name.trim() === ''} className="gap-1.5">
              {busy ? <Loader2 className="size-4 animate-spin" /> : null} Create key
            </Button>
          </form>

          {loading ? (
            <p className="text-muted-foreground text-sm">Loading keys…</p>
          ) : activeKeys.length === 0 ? (
            <p className="text-muted-foreground text-sm">No API keys yet.</p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {activeKeys.map((key) => (
                <li
                  key={key.id}
                  className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
                >
                  <div className="flex min-w-0 flex-col">
                    <span className="font-medium">{key.name}</span>
                    <span className="text-muted-foreground font-mono text-xs">{key.prefix}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {key.scopes.map((scope) => (
                      <Badge key={scope} variant="secondary" className="text-[10px]">
                        {scope}
                      </Badge>
                    ))}
                    <span className="text-muted-foreground text-xs">
                      {key.lastUsedAt
                        ? `used ${new Date(key.lastUsedAt).toLocaleDateString()}`
                        : 'never used'}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-muted-foreground hover:text-destructive size-8"
                      onClick={() => void revoke(key.id)}
                      aria-label="Revoke"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
