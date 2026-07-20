'use client';

import {
  Badge,
  Input,
  ScrollArea,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@chatbot-pro/ui';
import { ChevronDown, ExternalLink, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';

import type { KnowledgeSourceView } from './kb-types';

import { WebsiteKnowledge } from '@/components/knowledge-base/website-knowledge';
import { formatCompact } from '@/lib/format';

interface SourceDoc {
  id: string;
  url: string | null;
  title: string | null;
  description: string | null;
  status: string;
  wordCount: number;
  chunkCount: number;
  vectorCount: number;
}

interface ChunkView {
  id: string;
  chunkIndex: number;
  content: string;
  tokenEstimate: number;
  hasEmbedding: boolean;
}

export function SourceDrawer({
  source,
  onClose,
}: {
  source: KnowledgeSourceView | null;
  onClose: () => void;
}) {
  const [docs, setDocs] = useState<SourceDoc[] | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [chunks, setChunks] = useState<Record<string, ChunkView[]>>({});
  const [query, setQuery] = useState('');

  useEffect(() => {
    setDocs(null);
    setExpanded(null);
    setChunks({});
    setQuery('');
    if (!source) return;
    void (async () => {
      const res = await fetch(`/api/knowledge-base/sources/${encodeURIComponent(source.id)}`, {
        cache: 'no-store',
      });
      if (res.ok) setDocs(((await res.json()) as { documents: SourceDoc[] }).documents);
      else setDocs([]);
    })();
  }, [source]);

  const toggle = useCallback(
    async (docId: string) => {
      if (expanded === docId) {
        setExpanded(null);
        return;
      }
      setExpanded(docId);
      if (!chunks[docId]) {
        const res = await fetch(`/api/knowledge-base/documents/${docId}/chunks`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const data = (await res.json()) as { chunks: ChunkView[] };
          setChunks((prev) => ({ ...prev, [docId]: data.chunks }));
        }
      }
    },
    [expanded, chunks],
  );

  const isWebsite = source?.kind === 'website';

  const filtered = useMemo(() => {
    if (!docs) return null;
    const q = query.trim().toLowerCase();
    if (!q) return docs;
    return docs.filter((d) =>
      [d.title, d.url, d.description].some((v) => v?.toLowerCase().includes(q)),
    );
  }, [docs, query]);

  return (
    <Sheet open={!!source} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-xl">
        {source ? (
          <>
            <SheetHeader className="border-b p-5">
              <SheetTitle className="truncate">{source.name}</SheetTitle>
              <SheetDescription className="truncate">{source.detail}</SheetDescription>
              <div className="text-muted-foreground mt-2 grid grid-cols-5 gap-2 text-xs">
                <DrawerStat label={isWebsite ? 'Pages' : 'Docs'} value={source.documents} />
                <DrawerStat label="Chunks" value={source.chunks} />
                <DrawerStat label="Embeddings" value={source.embeddings} />
                {isWebsite ? (
                  <DrawerStat label="Images" value={source.imageCount ?? 0} />
                ) : (
                  <DrawerStat label="Tokens" value={source.tokens} compact />
                )}
                <div className="flex flex-col">
                  <span className="text-foreground text-sm font-semibold">
                    {relTime(source.lastIndexedAt)}
                  </span>
                  <span>Updated</span>
                </div>
              </div>
            </SheetHeader>

            <Tabs
              defaultValue={isWebsite ? 'knowledge' : 'pages'}
              className="flex min-h-0 flex-1 flex-col gap-0"
            >
              <TabsList className="mx-4 mt-3 self-start">
                {isWebsite ? <TabsTrigger value="knowledge">Knowledge</TabsTrigger> : null}
                <TabsTrigger value="pages">{isWebsite ? 'Pages' : 'Documents'}</TabsTrigger>
              </TabsList>

              {isWebsite ? (
                <TabsContent value="knowledge" className="min-h-0 flex-1">
                  <ScrollArea className="h-full">
                    <div className="p-4">
                      <WebsiteKnowledge sourceId={source.id.slice(4)} />
                    </div>
                  </ScrollArea>
                </TabsContent>
              ) : null}

              <TabsContent value="pages" className="min-h-0 flex-1">
                <div className="relative px-4 pt-3">
                  <Search className="text-muted-foreground left-6.5 absolute top-1/2 size-4 -translate-y-1/2" />
                  <Input
                    placeholder="Search inside this source…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="pl-8"
                  />
                </div>
                <ScrollArea className="h-full">
                  <div className="flex flex-col gap-2 p-4">
                    {filtered === null ? (
                      [0, 1, 2].map((i) => <Skeleton key={i} className="h-14 w-full" />)
                    ) : filtered.length === 0 ? (
                      <p className="text-muted-foreground py-8 text-center text-sm">
                        {query ? 'No pages match your search.' : 'No pages in this source.'}
                      </p>
                    ) : (
                      filtered.map((d) => (
                        <div key={d.id} className="rounded-lg border">
                          <button
                            type="button"
                            onClick={() => void toggle(d.id)}
                            className="hover:bg-accent/50 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors"
                          >
                            <div className="flex min-w-0 flex-1 flex-col">
                              <span className="truncate text-sm font-medium">
                                {d.title ?? d.url ?? 'Document'}
                              </span>
                              <span className="text-muted-foreground truncate text-xs">
                                {d.url ?? ''} · {d.wordCount} words · {d.chunkCount} chunks ·{' '}
                                {d.vectorCount} vectors
                              </span>
                            </div>
                            {d.url ? (
                              <a
                                href={d.url}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="text-muted-foreground hover:text-foreground shrink-0"
                              >
                                <ExternalLink className="size-3.5" />
                              </a>
                            ) : null}
                            <ChevronDown
                              className={`text-muted-foreground size-4 shrink-0 transition-transform ${
                                expanded === d.id ? 'rotate-180' : ''
                              }`}
                            />
                          </button>
                          {expanded === d.id ? (
                            <div className="flex flex-col gap-2 border-t p-3">
                              {!chunks[d.id] ? (
                                <Skeleton className="h-20 w-full" />
                              ) : (
                                <ChunkList chunks={chunks[d.id]!} query={query} />
                              )}
                            </div>
                          ) : null}
                        </div>
                      ))
                    )}
                  </div>
                </ScrollArea>
              </TabsContent>
            </Tabs>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function relTime(iso: string | null): string {
  if (!iso) return 'never';
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h}h`;
  return `${Math.round(h / 24)}d`;
}

function ChunkList({ chunks, query }: { chunks: ChunkView[]; query: string }) {
  const q = query.trim().toLowerCase();
  const shown = q ? chunks.filter((c) => c.content.toLowerCase().includes(q)) : chunks;
  if (shown.length === 0) {
    return <p className="text-muted-foreground text-xs">No chunks match your search.</p>;
  }
  return (
    <>
      {shown.map((c) => (
        <div key={c.id} className="bg-muted/40 rounded-md p-2.5 text-xs">
          <div className="text-muted-foreground mb-1 flex items-center justify-between">
            <span>Chunk {c.chunkIndex + 1}</span>
            <span className="flex items-center gap-2">
              <span>{c.tokenEstimate} tok</span>
              <Badge variant={c.hasEmbedding ? 'success' : 'warning'} className="text-[10px]">
                {c.hasEmbedding ? 'embedded' : 'no vector'}
              </Badge>
            </span>
          </div>
          <p className="text-foreground/90 line-clamp-6 whitespace-pre-wrap">{c.content}</p>
        </div>
      ))}
    </>
  );
}

function DrawerStat({
  label,
  value,
  compact,
}: {
  label: string;
  value: number;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-col">
      <span className="text-foreground text-sm font-semibold tabular-nums">
        {compact ? formatCompact(value) : value.toLocaleString()}
      </span>
      <span>{label}</span>
    </div>
  );
}
