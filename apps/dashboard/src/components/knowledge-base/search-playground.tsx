'use client';

import { Badge, Button, Card, CardContent, cn, Input, Slider, Switch } from '@chatbot-pro/ui';
import { ChevronDown, Clock, Code2, FileText, Loader2, Search, Sparkles } from 'lucide-react';
import { useState } from 'react';

import { useSearch, type SearchResultItem } from '@/components/knowledge-base/use-search';

const SOURCE_LABEL: Record<string, string> = {
  WEBSITE: 'Website',
  MANUAL: 'Manual',
  SHOPIFY_PRODUCT: 'Shopify',
  FILE_UPLOAD: 'File',
};

const EXAMPLES = [
  'What financing options are available?',
  'How do I schedule a viewing?',
  'return policy',
];

function fmt(value: number | null, digits = 3): string {
  return value === null ? '—' : value.toFixed(digits);
}

function ScoreChip({ label, value, tone }: { label: string; value: number | null; tone: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium',
        tone,
      )}
      title={`${label} score`}
    >
      {label} <span className="font-mono tabular-nums">{fmt(value)}</span>
    </span>
  );
}

export function SearchPlayground() {
  const { result, running, error, run } = useSearch();
  const [query, setQuery] = useState('');
  const [topK, setTopK] = useState(5);
  const [vectorWeight, setVectorWeight] = useState(0.6);
  const [keywordWeight, setKeywordWeight] = useState(0.4);
  const [minSimilarity, setMinSimilarity] = useState(0.2);
  const [rerank, setRerank] = useState(true);
  const [developer, setDeveloper] = useState(false);
  const [showContext, setShowContext] = useState(false);

  function submit(value?: string) {
    const q = (value ?? query).trim();
    if (q === '' || running) return;
    if (value) setQuery(value);
    run(q, { topK, vectorWeight, keywordWeight, minSimilarity, rerank });
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Query */}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="flex flex-col gap-3"
      >
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Ask a question about your knowledge base…"
              className="pl-9"
              aria-label="Search query"
            />
          </div>
          <Button type="submit" disabled={query.trim() === '' || running} className="min-w-28">
            {running ? (
              <>
                <Loader2 className="animate-spin" /> Searching
              </>
            ) : (
              <>
                <Sparkles /> Search
              </>
            )}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-muted-foreground text-xs">Try:</span>
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => submit(example)}
              className="border-border/70 text-muted-foreground hover:text-foreground hover:bg-accent rounded-md border px-2 py-0.5 text-xs transition-colors"
            >
              {example}
            </button>
          ))}
        </div>
      </form>

      {/* Options */}
      <Card className="gap-0 py-0">
        <CardContent className="grid grid-cols-1 gap-5 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium">Top K</span>
            <Input
              type="number"
              min={1}
              max={50}
              value={topK}
              onChange={(event) => setTopK(Math.max(1, Number(event.target.value) || 1))}
            />
          </label>
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs font-medium">
              <span>Vector weight</span>
              <span className="text-muted-foreground font-mono tabular-nums">
                {vectorWeight.toFixed(2)}
              </span>
            </div>
            <Slider
              value={vectorWeight}
              min={0}
              max={1}
              step={0.05}
              onValueChange={setVectorWeight}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs font-medium">
              <span>Keyword weight</span>
              <span className="text-muted-foreground font-mono tabular-nums">
                {keywordWeight.toFixed(2)}
              </span>
            </div>
            <Slider
              value={keywordWeight}
              min={0}
              max={1}
              step={0.05}
              onValueChange={setKeywordWeight}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between text-xs font-medium">
              <span>Min similarity</span>
              <span className="text-muted-foreground font-mono tabular-nums">
                {minSimilarity.toFixed(2)}
              </span>
            </div>
            <Slider
              value={minSimilarity}
              min={0}
              max={1}
              step={0.05}
              onValueChange={setMinSimilarity}
            />
          </div>
          <div className="flex items-center justify-between gap-2 sm:col-span-2 lg:col-span-4">
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={rerank} onCheckedChange={setRerank} aria-label="Re-ranking" />
              <span className="font-medium">Re-ranking</span>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Switch
                checked={developer}
                onCheckedChange={setDeveloper}
                aria-label="Developer mode"
              />
              <span className="flex items-center gap-1 font-medium">
                <Code2 className="size-3.5" /> Developer mode
              </span>
            </label>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="border-destructive/30 bg-destructive/5 text-destructive rounded-md border px-3 py-2.5 text-sm">
          {error}
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">
              {result.results.length} {result.results.length === 1 ? 'result' : 'results'}
            </span>
            <Badge variant="secondary" className="gap-1.5">
              <Clock className="size-3" /> {result.timings.totalMs} ms
            </Badge>
            <Badge variant="outline">
              rerank: {result.reranked ? result.rerankProvider : 'off'}
            </Badge>
            {result.cached && <Badge variant="outline">cached</Badge>}
          </div>

          {result.results.length === 0 ? (
            <Card className="border-dashed py-0 shadow-none">
              <CardContent className="flex flex-col items-center gap-2 px-6 py-12 text-center">
                <span className="bg-muted text-muted-foreground flex size-11 items-center justify-center rounded-full">
                  <Search className="size-5" />
                </span>
                <p className="font-medium">No matching chunks</p>
                <p className="text-muted-foreground text-sm">
                  Try a different query, lower the similarity threshold, or index more content
                  first.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="flex flex-col gap-3">
              {result.results.map((item) => (
                <ResultCard key={item.chunkId} item={item} developer={developer} />
              ))}
            </div>
          )}

          {/* Assembled context */}
          {result.results.length > 0 && (
            <Card className="gap-0 py-0">
              <button
                type="button"
                onClick={() => setShowContext((open) => !open)}
                className="hover:bg-accent/40 flex items-center justify-between gap-2 rounded-t-xl px-4 py-3 text-left transition-colors"
              >
                <span className="flex items-center gap-2 text-sm font-medium">
                  <FileText className="text-muted-foreground size-4" /> Assembled context ·{' '}
                  {result.contextTokens} tokens · {result.citations.length} citations
                </span>
                <ChevronDown
                  className={cn(
                    'text-muted-foreground size-4 transition-transform',
                    showContext && 'rotate-180',
                  )}
                />
              </button>
              {showContext && (
                <div className="flex flex-col gap-3 border-t p-4">
                  <pre className="bg-muted/50 max-h-80 overflow-auto whitespace-pre-wrap rounded-lg border p-3 font-mono text-xs leading-relaxed">
                    {result.context || '(empty)'}
                  </pre>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-muted-foreground text-xs font-medium">Citations</span>
                    {result.citations.map((citation, index) => (
                      <div
                        key={citation.chunkId}
                        className="text-muted-foreground truncate text-xs"
                      >
                        <span className="text-foreground">[{index + 1}]</span>{' '}
                        {citation.title ?? citation.url ?? citation.documentId}{' '}
                        <span className="font-mono">({fmt(citation.score)})</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          )}

          {developer && <DebugTimings timings={result.timings} tokens={result.contextTokens} />}
        </div>
      )}
    </div>
  );
}

function ResultCard({ item, developer }: { item: SearchResultItem; developer: boolean }) {
  return (
    <Card className="gap-0 py-0">
      <CardContent className="flex flex-col gap-2.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-start gap-2.5">
            <span className="bg-muted text-muted-foreground mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md text-xs font-semibold tabular-nums">
              {item.rank}
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-medium">{item.title ?? 'Untitled chunk'}</span>
              {item.url && (
                <span className="text-muted-foreground truncate font-mono text-xs">{item.url}</span>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Badge variant="secondary">{SOURCE_LABEL[item.source] ?? item.source}</Badge>
            <Badge variant="outline" className="font-mono tabular-nums">
              {fmt(item.score)}
            </Badge>
          </div>
        </div>

        <p className="text-muted-foreground line-clamp-3 text-pretty text-sm leading-relaxed">
          {item.content}
        </p>

        <div className="flex flex-wrap items-center gap-1.5">
          <ScoreChip
            label="Vector"
            value={item.vectorScore}
            tone="bg-blue-500/12 text-blue-700 dark:text-blue-300"
          />
          <ScoreChip
            label="Keyword"
            value={item.keywordScore}
            tone="bg-amber-500/12 text-amber-700 dark:text-amber-300"
          />
          <ScoreChip
            label="Hybrid"
            value={item.hybridScore}
            tone="bg-violet-500/12 text-violet-700 dark:text-violet-300"
          />
          {item.rerankScore !== null && (
            <ScoreChip
              label="Rerank"
              value={item.rerankScore}
              tone="bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
            />
          )}
        </div>

        {developer && (
          <div className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1 rounded-md border border-dashed p-3 font-mono text-[11px] sm:grid-cols-4">
            <DebugStat label="Raw vector" value={fmt(item.vectorScore, 4)} />
            <DebugStat label="Raw keyword" value={fmt(item.keywordScore, 4)} />
            <DebugStat label="Hybrid" value={fmt(item.hybridScore, 4)} />
            <DebugStat label="Rerank" value={fmt(item.rerankScore, 4)} />
            <DebugStat label="Final score" value={fmt(item.score, 4)} />
            <DebugStat label="Final rank" value={String(item.rank)} />
            <DebugStat label="Tokens" value={String(item.tokenEstimate)} />
            <DebugStat label="Chunk idx" value={String(item.chunkIndex)} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function DebugStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-muted-foreground text-[10px] uppercase tracking-wide">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

function DebugTimings({
  timings,
  tokens,
}: {
  timings: {
    embeddingMs: number;
    vectorMs: number;
    keywordMs: number;
    rerankMs: number;
    contextMs: number;
    totalMs: number;
  };
  tokens: number;
}) {
  const rows: [string, string][] = [
    ['Embedding', `${timings.embeddingMs} ms`],
    ['Vector search', `${timings.vectorMs} ms`],
    ['Keyword search', `${timings.keywordMs} ms`],
    ['Re-ranking', `${timings.rerankMs} ms`],
    ['Context build', `${timings.contextMs} ms`],
    ['Total', `${timings.totalMs} ms`],
    ['Retrieved tokens', String(tokens)],
  ];
  return (
    <Card className="gap-0 py-0">
      <CardContent className="p-4">
        <span className="text-muted-foreground mb-2 flex items-center gap-1.5 text-xs font-medium">
          <Code2 className="size-3.5" /> Pipeline timings
        </span>
        <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-4">
          {rows.map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">{label}</span>
              <span className="font-mono tabular-nums">{value}</span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
