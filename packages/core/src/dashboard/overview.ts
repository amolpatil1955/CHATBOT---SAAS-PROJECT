import { prisma } from '@chatbot-pro/database';

import { getAnalyticsOverview } from '../analytics';
import { getMerchantContext } from '../merchant/context';
import { resolveDashboardStore } from '../store';

import type { MerchantContext } from '../merchant/types';

/** Headline counters shown on the Overview page. */
export interface DashboardStats {
  documents: number;
  conversations: number;
  chatbots: number;
}

export interface DashboardOverview {
  context: MerchantContext;
  stats: DashboardStats;
}

/**
 * Headline counters for a store. Real DB aggregates (currently zero) — no
 * AI/RAG logic involved.
 */
export async function getDashboardStats(storeId: string): Promise<DashboardStats> {
  const [documents, conversations] = await Promise.all([
    prisma.document.count({ where: { storeId } }),
    prisma.conversation.count({ where: { storeId } }),
  ]);

  return {
    documents,
    conversations,
    // No Chatbot model yet (Milestone 2). Reported as zero.
    chatbots: 0,
  };
}

/**
 * Aggregate everything the Overview page needs: tenant context + headline stats.
 * Returns `null` when the store has not been provisioned yet.
 */
export async function getDashboardOverview(shopDomain: string): Promise<DashboardOverview | null> {
  const context = await getMerchantContext(shopDomain);
  if (!context) return null;

  const stats = await getDashboardStats(context.store.id);
  return { context, stats };
}

// ── Rich home-page data (real, replaces the mock overview) ──────────────────

export type StatTone = 'positive' | 'negative' | 'neutral';

export interface HomeStat {
  id: string;
  label: string;
  value: string;
  delta: number;
  tone: StatTone;
  hint: string;
}

export interface HomeOnboardingStep {
  id: string;
  title: string;
  description: string;
  href: string;
  done: boolean;
}

export interface HomeActivity {
  id: string;
  title: string;
  meta: string;
  time: string;
}

export interface DashboardHomeData {
  user: { name: string; email: string; role: string; initials: string };
  storeName: string;
  stats: HomeStat[];
  usageSeries: { date: string; value: number }[];
  usageTotal: number;
  resolution: { value: number; resolved: number; total: number };
  onboarding: HomeOnboardingStep[];
  activity: HomeActivity[];
}

const compact = (n: number): string =>
  new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
const toneOf = (n: number): StatTone => (n > 0 ? 'positive' : n < 0 ? 'negative' : 'neutral');
const initialsOf = (name: string): string =>
  name
    .split(/\s+/)
    .map((w) => w[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'OP';

function relativeTime(date: Date | null): string {
  if (!date) return '—';
  const diffMs = Date.now() - date.getTime();
  const mins = Math.round(diffMs / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}

export interface DashboardIdentity {
  user: { name: string; email: string; role: string; initials: string };
  store: { id: string; name: string; domain: string; plan: string; initials: string };
}

const titleCase = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

/** Lightweight identity (user + store + plan) for the app shell (sidebar/topbar). */
export async function getDashboardIdentity(): Promise<DashboardIdentity> {
  const storeId = await resolveDashboardStore();
  const store = await prisma.store.findUniqueOrThrow({
    where: { id: storeId },
    include: {
      organization: {
        include: { users: { orderBy: { createdAt: 'asc' }, take: 1 }, subscription: true },
      },
    },
  });
  const owner = store.organization.users[0] ?? null;
  const plan = store.organization.subscription?.plan ?? store.organization.plan;
  const storeName = store.name ?? 'Your store';
  return {
    user: {
      name: owner?.name ?? 'Operator',
      email: owner?.email ?? '',
      role: owner?.role ?? 'OWNER',
      initials: initialsOf(owner?.name ?? 'Operator'),
    },
    store: {
      id: store.id,
      name: storeName,
      domain: store.shopifyDomain,
      plan: titleCase(plan),
      initials: initialsOf(storeName),
    },
  };
}

/** All data the Overview (home) page renders — real DB + analytics aggregates. */
export async function getDashboardHomeData(): Promise<DashboardHomeData> {
  const storeId = await resolveDashboardStore();
  const store = await prisma.store.findUniqueOrThrow({
    where: { id: storeId },
    include: { organization: { include: { users: { orderBy: { createdAt: 'asc' }, take: 1 } } } },
  });

  const [overview, recent] = await Promise.all([
    getAnalyticsOverview(storeId, { rangeDays: 30, granularity: 'day' }),
    prisma.conversation.findMany({
      where: { storeId },
      orderBy: { lastMessageAt: 'desc' },
      take: 6,
      select: { id: true, title: true, lastMessageAt: true, messageCount: true },
    }),
  ]);

  const owner = store.organization.users[0] ?? null;
  const dateFmt = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

  const stats: HomeStat[] = [
    {
      id: 'ai-agents',
      label: 'AI Assistant',
      value: '1',
      delta: 0,
      tone: 'neutral',
      hint: 'built-in support agent',
    },
    {
      id: 'knowledge-sources',
      label: 'Documents',
      value: compact(overview.totalDocuments),
      delta: 0,
      tone: 'neutral',
      hint: `${overview.indexedDocuments} indexed`,
    },
    {
      id: 'documents',
      label: 'Chunks',
      value: compact(overview.totalChunks),
      delta: 0,
      tone: 'neutral',
      hint: `${overview.totalVectors} vectors`,
    },
    {
      id: 'conversations',
      label: 'Conversations',
      value: compact(overview.conversations),
      delta: overview.deltas.conversations,
      tone: toneOf(overview.deltas.conversations),
      hint: 'last 30 days',
    },
    {
      id: 'token-usage',
      label: 'Token Usage',
      value: compact(overview.tokens.total),
      delta: 0,
      tone: 'neutral',
      hint: `$${overview.costUsd.toFixed(2)} spent`,
    },
    {
      id: 'resolution-rate',
      label: 'Resolution Rate',
      value: `${Math.round(overview.resolutionRate * 100)}%`,
      delta: 0,
      tone: 'positive',
      hint: 'AI-resolved',
    },
  ];

  const usageSeries = overview.series.conversations.map((p) => ({
    date: dateFmt.format(new Date(p.date)),
    value: p.value,
  }));

  return {
    user: {
      name: owner?.name ?? 'Operator',
      email: owner?.email ?? '',
      role: owner?.role ?? 'OWNER',
      initials: initialsOf(owner?.name ?? 'Operator'),
    },
    storeName: store.name ?? 'your store',
    stats,
    usageSeries,
    usageTotal: usageSeries.reduce((s, p) => s + p.value, 0),
    resolution: {
      value: overview.resolutionRate,
      resolved: Math.round(overview.resolutionRate * overview.conversations),
      total: overview.conversations,
    },
    onboarding: [
      {
        id: 'website',
        title: 'Connect your website',
        description: 'Fetch your site to build the knowledge base',
        href: '/knowledge-base',
        done: store.onboardingWebsiteConnected,
      },
      {
        id: 'pdfs',
        title: 'Upload documents',
        description: 'Add PDFs and files to the knowledge base',
        href: '/knowledge-base',
        done: store.onboardingPdfsUploaded,
      },
      {
        id: 'products',
        title: 'Sync your catalog',
        description: 'Import your Shopify products',
        href: '/integrations',
        done: store.onboardingProductsSynced,
      },
      {
        id: 'widget',
        title: 'Go live with the widget',
        description: 'Embed the assistant on your storefront',
        href: '/widget',
        done: overview.conversations > 0,
      },
    ],
    activity: recent.map((c) => ({
      id: c.id,
      title: c.title ?? 'Conversation',
      meta: `${c.messageCount} messages`,
      time: relativeTime(c.lastMessageAt),
    })),
  };
}
