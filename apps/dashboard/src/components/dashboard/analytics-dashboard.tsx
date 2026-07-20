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
  Progress,
} from '@chatbot-pro/ui';
import {
  CircleDollarSign,
  Clock,
  Download,
  FileText,
  Gauge,
  MessagesSquare,
  RefreshCw,
  ShoppingBag,
  Target,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import type { DeltaTone, UsagePoint } from '@/lib/mock-data';

import { StatCard } from '@/components/dashboard/stat-card';
import { UsageChart } from '@/components/dashboard/usage-chart';
import { formatNumber } from '@/lib/format';

interface Overview {
  rangeDays: number;
  granularity: string;
  generatedAt: string;
  visitors: number;
  conversations: number;
  messages: number;
  userMessages: number;
  assistantMessages: number;
  tokens: { input: number; output: number; total: number };
  costUsd: number;
  avgLatencyMs: number;
  p95LatencyMs: number;
  resolutionRate: number;
  failedCount: number;
  unansweredCount: number;
  avgTopScore: number;
  confidentRate: number;
  deltas: { conversations: number; messages: number; costUsd: number; avgLatencyMs: number };
  series: {
    conversations: UsagePoint[];
    messages: UsagePoint[];
    tokens: UsagePoint[];
    costUsd: UsagePoint[];
  };
  modelUsage: { model: string; messages: number; tokens: number; costUsd: number }[];
  topQuestions: { question: string; count: number }[];
  topDocuments: { documentId: string; title: string; source: string; refs: number }[];
  topProducts: { documentId: string; title: string; source: string; refs: number }[];
  knowledgeCoverage: {
    source: string;
    total: number;
    indexed: number;
    chunks: number;
    vectors: number;
  }[];
  totalDocuments: number;
  indexedDocuments: number;
  totalChunks: number;
  totalVectors: number;
}

const RANGES = [
  { days: 7, label: '7d' },
  { days: 30, label: '30d' },
  { days: 90, label: '90d' },
];

const METRICS = [
  { key: 'messages', label: 'Messages' },
  { key: 'conversations', label: 'Conversations' },
  { key: 'tokens', label: 'Tokens' },
  { key: 'costUsd', label: 'Cost' },
] as const;

type MetricKey = (typeof METRICS)[number]['key'];

const SOURCE_LABEL: Record<string, string> = {
  WEBSITE: 'Website',
  MANUAL: 'Manual',
  FILE_UPLOAD: 'PDF',
  SHOPIFY_PRODUCT: 'Products',
  SHOPIFY_COLLECTION: 'Collections',
  SHOPIFY_PAGE: 'Pages',
  SHOPIFY_ARTICLE: 'Articles',
  SHOPIFY_POLICY: 'Policies',
};

function usd(value: number): string {
  return value >= 1 ? `$${value.toFixed(2)}` : `$${value.toFixed(4)}`;
}

function toneFor(delta: number, invert = false): DeltaTone {
  if (delta === 0) return 'neutral';
  const good = invert ? delta < 0 : delta > 0;
  return good ? 'positive' : 'negative';
}

export function AnalyticsDashboard() {
  const [data, setData] = useState<Overview | null>(null);
  const [days, setDays] = useState(30);
  const [metric, setMetric] = useState<MetricKey>('messages');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setRefreshing(true);
      try {
        const response = await fetch(`/api/analytics?days=${days}`);
        const json = (await response.json()) as Overview & { error?: string };
        if (!response.ok) {
          setError(json.error ?? 'Failed to load analytics.');
        } else {
          setData(json);
          setError(null);
        }
      } catch {
        setError('Could not reach the server.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [days],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Realtime: refresh silently every 20s.
  useEffect(() => {
    const timer = setInterval(() => void load(true), 20_000);
    return () => clearInterval(timer);
  }, [load]);

  if (loading) {
    return <p className="text-muted-foreground py-16 text-center text-sm">Loading analytics…</p>;
  }
  if (error && !data) {
    return <p className="text-destructive py-16 text-center text-sm">{error}</p>;
  }
  if (!data) return null;

  const cards: {
    label: string;
    value: string;
    delta: number;
    tone: DeltaTone;
    hint: string;
    icon: LucideIcon;
  }[] = [
    {
      label: 'Visitors',
      value: formatNumber(data.visitors),
      delta: 0,
      tone: 'neutral',
      hint: `${days}d`,
      icon: Users,
    },
    {
      label: 'Conversations',
      value: formatNumber(data.conversations),
      delta: data.deltas.conversations,
      tone: toneFor(data.deltas.conversations),
      hint: 'vs prev period',
      icon: MessagesSquare,
    },
    {
      label: 'Messages',
      value: formatNumber(data.messages),
      delta: data.deltas.messages,
      tone: toneFor(data.deltas.messages),
      hint: 'vs prev period',
      icon: Zap,
    },
    {
      label: 'Resolution rate',
      value: `${Math.round(data.resolutionRate * 100)}%`,
      delta: 0,
      tone: 'neutral',
      hint: `${data.unansweredCount} unanswered`,
      icon: Target,
    },
    {
      label: 'Avg latency',
      value: `${(data.avgLatencyMs / 1000).toFixed(2)}s`,
      delta: data.deltas.avgLatencyMs,
      tone: toneFor(data.deltas.avgLatencyMs, true),
      hint: `p95 ${(data.p95LatencyMs / 1000).toFixed(1)}s`,
      icon: Clock,
    },
    {
      label: 'Est. cost',
      value: usd(data.costUsd),
      delta: data.deltas.costUsd,
      tone: 'neutral',
      hint: `${formatNumber(data.tokens.total)} tokens`,
      icon: CircleDollarSign,
    },
  ];

  const metricSeries = data.series[metric];
  const metricLabel = METRICS.find((m) => m.key === metric)?.label ?? '';

  return (
    <div className="flex flex-col gap-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="bg-muted flex items-center gap-1 rounded-lg p-1">
          {RANGES.map((range) => (
            <button
              key={range.days}
              type="button"
              onClick={() => setDays(range.days)}
              className={cn(
                'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                days === range.days
                  ? 'bg-background shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {range.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
            </span>
            Live
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void load()}
            disabled={refreshing}
            className="gap-1.5"
          >
            <RefreshCw className={cn('size-3.5', refreshing && 'animate-spin')} /> Refresh
          </Button>
          <Button variant="outline" size="sm" asChild className="gap-1.5">
            <a href={`/api/analytics/export?format=csv&days=${days}`}>
              <Download className="size-3.5" /> CSV
            </a>
          </Button>
          <Button variant="outline" size="sm" asChild className="gap-1.5">
            <a href={`/api/analytics/export?format=json&days=${days}`}>
              <Download className="size-3.5" /> JSON
            </a>
          </Button>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {cards.map((card) => (
          <StatCard key={card.label} {...card} />
        ))}
      </div>

      {/* Trend chart */}
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle className="text-base">{metricLabel} over time</CardTitle>
            <CardDescription className="capitalize">by {data.granularity}</CardDescription>
          </div>
          <div className="bg-muted flex items-center gap-1 rounded-lg p-1">
            {METRICS.map((m) => (
              <button
                key={m.key}
                type="button"
                onClick={() => setMetric(m.key)}
                className={cn(
                  'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                  metric === m.key
                    ? 'bg-background shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          {metricSeries.length > 1 ? (
            <UsageChart data={metricSeries} />
          ) : (
            <p className="text-muted-foreground py-16 text-center text-sm">Not enough data yet.</p>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Answer quality */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Gauge className="size-4" /> Answer quality
            </CardTitle>
            <CardDescription>
              How often the assistant answered confidently from the knowledge base.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <QualityBar
              label="Resolution rate"
              value={data.resolutionRate}
              display={`${Math.round(data.resolutionRate * 100)}%`}
            />
            <QualityBar
              label="Avg. retrieval score"
              value={Math.min(1, data.avgTopScore)}
              display={data.avgTopScore.toFixed(3)}
            />
            <div className="grid grid-cols-3 gap-3 text-center">
              <MiniStat
                label="Answered"
                value={data.assistantMessages - data.unansweredCount - data.failedCount}
              />
              <MiniStat label="Unanswered" value={data.unansweredCount} />
              <MiniStat label="Errors" value={data.failedCount} />
            </div>
          </CardContent>
        </Card>

        {/* Knowledge coverage */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="size-4" /> Knowledge coverage
            </CardTitle>
            <CardDescription>
              {formatNumber(data.indexedDocuments)}/{formatNumber(data.totalDocuments)} documents
              indexed · {formatNumber(data.totalVectors)} vectors
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            {data.knowledgeCoverage.length === 0 ? (
              <p className="text-muted-foreground text-sm">No documents yet.</p>
            ) : (
              data.knowledgeCoverage.map((row) => (
                <div key={row.source} className="flex items-center gap-3 text-sm">
                  <span className="w-24 shrink-0 truncate">
                    {SOURCE_LABEL[row.source] ?? row.source}
                  </span>
                  <Progress
                    value={row.total > 0 ? Math.round((row.indexed / row.total) * 100) : 0}
                    className="flex-1"
                  />
                  <span className="text-muted-foreground w-14 shrink-0 text-right font-mono text-xs">
                    {row.indexed}/{row.total}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Top questions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top questions</CardTitle>
          </CardHeader>
          <CardContent>
            <RankedList
              items={data.topQuestions.map((q) => ({ label: q.question, value: q.count }))}
              emptyLabel="No questions yet."
            />
          </CardContent>
        </Card>

        {/* Top products / documents */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShoppingBag className="size-4" /> Top{' '}
              {data.topProducts.length > 0 ? 'products' : 'sources'}
            </CardTitle>
            <CardDescription>Most-cited knowledge in answers.</CardDescription>
          </CardHeader>
          <CardContent>
            <RankedList
              items={(data.topProducts.length > 0 ? data.topProducts : data.topDocuments).map(
                (d) => ({
                  label: d.title,
                  value: d.refs,
                }),
              )}
              emptyLabel="No citations yet."
            />
          </CardContent>
        </Card>
      </div>

      {/* Model usage */}
      {data.modelUsage.length > 0 && (
        <Card className="gap-0 py-0">
          <CardHeader className="p-4">
            <CardTitle className="text-sm">Model usage</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ul className="divide-y">
              {data.modelUsage.map((model) => (
                <li
                  key={model.model}
                  className="flex items-center justify-between px-4 py-2.5 text-sm"
                >
                  <span className="font-mono">{model.model}</span>
                  <span className="text-muted-foreground flex items-center gap-3 text-xs">
                    <Badge variant="secondary">{formatNumber(model.messages)} msgs</Badge>
                    <span>{formatNumber(model.tokens)} tokens</span>
                    <span>{usd(model.costUsd)}</span>
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function QualityBar({ label, value, display }: { label: string; value: number; display: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between text-xs">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground font-mono tabular-nums">{display}</span>
      </div>
      <Progress value={Math.round(value * 100)} />
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-muted/40 flex flex-col rounded-lg border p-2">
      <span className="text-lg font-semibold tabular-nums">{Math.max(0, value)}</span>
      <span className="text-muted-foreground text-[10px] uppercase">{label}</span>
    </div>
  );
}

function RankedList({
  items,
  emptyLabel,
}: {
  items: { label: string; value: number }[];
  emptyLabel: string;
}) {
  if (items.length === 0) return <p className="text-muted-foreground text-sm">{emptyLabel}</p>;
  const max = items.reduce((m, item) => Math.max(m, item.value), 0) || 1;
  return (
    <ol className="flex flex-col gap-2">
      {items.slice(0, 8).map((item, index) => (
        <li key={`${item.label}-${index}`} className="flex items-center gap-2.5">
          <span className="text-muted-foreground w-4 shrink-0 text-right text-xs tabular-nums">
            {index + 1}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm">{item.label}</span>
              <span className="text-muted-foreground shrink-0 font-mono text-xs tabular-nums">
                {item.value}
              </span>
            </div>
            <div className="bg-muted mt-1 h-1.5 overflow-hidden rounded-full">
              <div
                className="bg-primary/60 h-full rounded-full"
                style={{ width: `${(item.value / max) * 100}%` }}
              />
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
