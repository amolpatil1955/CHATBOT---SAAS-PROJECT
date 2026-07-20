/**
 * Mock data for the dashboard UI (Milestone 2). Pure + serializable so it maps
 * cleanly onto real API responses later. Deterministic: no randomness or
 * wall-clock reads, so server and client render identically.
 */

export type Trend = 'up' | 'down' | 'flat';
export type DeltaTone = 'positive' | 'negative' | 'neutral';

export interface CurrentUser {
  name: string;
  email: string;
  role: string;
  initials: string;
}

export const currentUser: CurrentUser = {
  name: 'Frank Harris',
  email: 'frank@harrisluxuryrealty.com',
  role: 'Owner',
  initials: 'FH',
};

export interface Store {
  id: string;
  name: string;
  domain: string;
  plan: 'Free' | 'Starter' | 'Growth' | 'Enterprise';
  initials: string;
}

export const stores: Store[] = [
  {
    id: 'store_harris',
    name: 'Harris Luxury Realty',
    domain: 'harrisluxuryrealty.com',
    plan: 'Growth',
    initials: 'HL',
  },
  {
    id: 'store_acme',
    name: 'Acme Supply Co.',
    domain: 'acme-supply.myshopify.com',
    plan: 'Starter',
    initials: 'AS',
  },
  {
    id: 'store_north',
    name: 'Northwind Goods',
    domain: 'northwind.store',
    plan: 'Free',
    initials: 'NG',
  },
];

export const activeStoreId = stores[0]!.id;

// ── Onboarding checklist ───────────────────────────────────────────────
export interface ChecklistStep {
  id: string;
  title: string;
  description: string;
  href: string;
  done: boolean;
}

export const gettingStarted: ChecklistStep[] = [
  {
    id: 'install-app',
    title: 'Install App',
    description: 'ChatBot Pro is connected to your workspace.',
    href: '/settings',
    done: true,
  },
  {
    id: 'connect-store',
    title: 'Connect Store',
    description: 'Harris Luxury Realty is linked and syncing.',
    href: '/integrations',
    done: true,
  },
  {
    id: 'create-agent',
    title: 'Create AI Agent',
    description: 'Configure a support agent with your brand voice.',
    href: '/ai-agents',
    done: false,
  },
  {
    id: 'train-kb',
    title: 'Train Knowledge Base',
    description: 'Add sources so answers stay grounded in your content.',
    href: '/knowledge-base',
    done: false,
  },
  {
    id: 'publish-widget',
    title: 'Publish Widget',
    description: 'Embed the chat widget on your storefront.',
    href: '/widget',
    done: false,
  },
];

// ── Overview statistics ────────────────────────────────────────────────
export type StatId =
  | 'ai-agents'
  | 'knowledge-sources'
  | 'documents'
  | 'conversations'
  | 'token-usage'
  | 'resolution-rate';

export interface OverviewStat {
  id: StatId;
  label: string;
  value: string;
  delta: number;
  tone: DeltaTone;
  hint: string;
}

export const overviewStats: OverviewStat[] = [
  {
    id: 'ai-agents',
    label: 'AI Agents',
    value: '3',
    delta: 1,
    tone: 'neutral',
    hint: '3 published',
  },
  {
    id: 'knowledge-sources',
    label: 'Knowledge Sources',
    value: '8',
    delta: 2,
    tone: 'positive',
    hint: 'across 3 types',
  },
  {
    id: 'documents',
    label: 'Documents',
    value: '1,248',
    delta: 12.4,
    tone: 'positive',
    hint: 'indexed',
  },
  {
    id: 'conversations',
    label: 'Conversations',
    value: '3,492',
    delta: 8.1,
    tone: 'positive',
    hint: 'last 30 days',
  },
  {
    id: 'token-usage',
    label: 'Token Usage',
    value: '1.24M',
    delta: 5.6,
    tone: 'neutral',
    hint: '62% of plan',
  },
  {
    id: 'resolution-rate',
    label: 'Resolution Rate',
    value: '87%',
    delta: 2.3,
    tone: 'positive',
    hint: 'AI-resolved',
  },
];

/** Resolution-rate detail for the gauge. */
export const resolutionRate = { value: 0.87, resolved: 3038, total: 3492 };

// ── Usage series (30 days) ─────────────────────────────────────────────
export interface UsagePoint {
  date: string;
  value: number;
}

const DAY_MS = 86_400_000;
const USAGE_ANCHOR = Date.parse('2026-07-13T00:00:00Z');
const usageDateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

export const usageSeries: UsagePoint[] = Array.from({ length: 30 }, (_, i) => {
  const timestamp = USAGE_ANCHOR - (29 - i) * DAY_MS;
  const base = 88 + i * 3.4;
  const wave = 34 * Math.sin(i / 2.4) + 16 * Math.sin(i / 6.1 + 1);
  return { date: usageDateFormat.format(timestamp), value: Math.max(26, Math.round(base + wave)) };
});

export const usageTotal = usageSeries.reduce((sum, point) => sum + point.value, 0);

// ── Recent activity ────────────────────────────────────────────────────
export type ActivityKind = 'conversation' | 'agent' | 'document' | 'integration' | 'billing';

export interface ActivityEntry {
  id: string;
  kind: ActivityKind;
  title: string;
  meta: string;
  time: string;
}

export const recentActivity: ActivityEntry[] = [
  {
    id: 'a1',
    kind: 'conversation',
    title: 'Resolved a return-policy question',
    meta: 'Support Agent · Web widget',
    time: '4m ago',
  },
  {
    id: 'a2',
    kind: 'document',
    title: 'Indexed 24 new documents',
    meta: 'Knowledge Base · Help Center crawl',
    time: '38m ago',
  },
  {
    id: 'a3',
    kind: 'agent',
    title: 'Updated “Sales Assistant” instructions',
    meta: 'Frank Harris',
    time: '2h ago',
  },
  {
    id: 'a4',
    kind: 'integration',
    title: 'Connected Shopify products',
    meta: 'Integrations · 1,204 products',
    time: '5h ago',
  },
  {
    id: 'a5',
    kind: 'conversation',
    title: 'Escalated a billing dispute to a human',
    meta: 'Support Agent · Email',
    time: 'Yesterday',
  },
  {
    id: 'a6',
    kind: 'billing',
    title: 'Growth plan renewed',
    meta: 'Billing · $199/mo',
    time: 'Yesterday',
  },
];

// ── System health ──────────────────────────────────────────────────────
export type HealthStatus = 'operational' | 'degraded' | 'maintenance';

export interface HealthService {
  id: string;
  name: string;
  status: HealthStatus;
  detail: string;
}

export const systemHealth: HealthService[] = [
  { id: 'inference', name: 'AI Inference', status: 'operational', detail: '212ms avg latency' },
  { id: 'vector', name: 'Vector Search', status: 'operational', detail: '38ms p95' },
  {
    id: 'ingestion',
    name: 'Ingestion Workers',
    status: 'degraded',
    detail: 'Elevated queue depth',
  },
  { id: 'widget', name: 'Widget CDN', status: 'operational', detail: '100% uptime' },
];

// ── Notifications ──────────────────────────────────────────────────────
export type NotificationKind = 'conversation' | 'system' | 'billing';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  time: string;
  read: boolean;
}

export const notifications: AppNotification[] = [
  {
    id: 'n1',
    kind: 'conversation',
    title: '12 conversations need review',
    body: 'Low-confidence answers from the last hour.',
    time: '12m ago',
    read: false,
  },
  {
    id: 'n2',
    kind: 'system',
    title: 'Crawler running slowly',
    body: 'Crawler workers are catching up on a backlog.',
    time: '1h ago',
    read: false,
  },
  {
    id: 'n3',
    kind: 'billing',
    title: 'Approaching token limit',
    body: 'You have used 62% of your monthly tokens.',
    time: '6h ago',
    read: true,
  },
];

export const unreadNotifications = notifications.filter((n) => !n.read).length;

// ── AI models (catalog for the model selector) ─────────────────────────
export interface AiModel {
  id: string;
  name: string;
  provider: string;
  description: string;
  tier: 'Fastest' | 'Balanced' | 'Most capable';
  contextLabel: string;
  /** Relative indicators for the model cards (1–3 dots). */
  speed: 1 | 2 | 3;
  intelligence: 1 | 2 | 3;
  /** Optional highlight badge, e.g. "Recommended". */
  badge?: string;
}

export const aiModels: AiModel[] = [
  {
    id: 'claude-haiku-4-5',
    name: 'Claude Haiku 4.5',
    provider: 'Anthropic',
    description: 'Fastest and most cost-efficient. Great for high-volume, everyday support.',
    tier: 'Fastest',
    contextLabel: '200K context',
    speed: 3,
    intelligence: 2,
  },
  {
    id: 'claude-sonnet-5',
    name: 'Claude Sonnet 5',
    provider: 'Anthropic',
    description: 'The best balance of speed, quality, and cost for customer-facing agents.',
    tier: 'Balanced',
    contextLabel: '200K context',
    speed: 2,
    intelligence: 3,
    badge: 'Recommended',
  },
  {
    id: 'claude-opus-4-8',
    name: 'Claude Opus 4.8',
    provider: 'Anthropic',
    description: 'Most capable for complex reasoning, nuanced tone, and tricky escalations.',
    tier: 'Most capable',
    contextLabel: '200K context',
    speed: 1,
    intelligence: 3,
  },
];

export const defaultModelId = 'claude-sonnet-5';

export function getModelById(id: string): AiModel | undefined {
  return aiModels.find((model) => model.id === id);
}

// ── AI agents ──────────────────────────────────────────────────────────
export type AgentStatus = 'active' | 'draft' | 'paused';
export type WidgetPosition = 'left' | 'right';

export interface AgentWidgetTheme {
  /** Accent color as a hex string so it applies to inline previews. */
  accent: string;
  position: WidgetPosition;
  launcherLabel: string;
  showBranding: boolean;
}

export interface AiAgent {
  id: string;
  name: string;
  description: string;
  status: AgentStatus;
  /** Display name of the active model (kept in sync with `modelId`). */
  model: string;
  modelId: string;
  temperature: number;
  systemPrompt: string;
  greeting: string;
  suggestedQuestions: string[];
  knowledgeSourceIds: string[];
  widget: AgentWidgetTheme;
  conversations: number;
  resolutionRate: number;
  initials: string;
  /** Avatar accent color token key from `agentAccents`. */
  accent: AgentAccent;
  updatedAt: string;
}

/** Avatar / brand accent options offered in the editor. */
export type AgentAccent = 'violet' | 'blue' | 'emerald' | 'amber' | 'rose' | 'slate';

export interface AccentOption {
  id: AgentAccent;
  label: string;
  /** Hex used for widget previews. */
  hex: string;
  /** Tailwind classes for the avatar chip. */
  swatch: string;
  avatar: string;
}

export const agentAccents: AccentOption[] = [
  {
    id: 'violet',
    label: 'Violet',
    hex: '#7c5cff',
    swatch: 'bg-violet-500',
    avatar: 'bg-violet-500/12 text-violet-600 dark:text-violet-300',
  },
  {
    id: 'blue',
    label: 'Blue',
    hex: '#2f7bf6',
    swatch: 'bg-blue-500',
    avatar: 'bg-blue-500/12 text-blue-600 dark:text-blue-300',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    hex: '#12a670',
    swatch: 'bg-emerald-500',
    avatar: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-300',
  },
  {
    id: 'amber',
    label: 'Amber',
    hex: '#e0952a',
    swatch: 'bg-amber-500',
    avatar: 'bg-amber-500/15 text-amber-600 dark:text-amber-300',
  },
  {
    id: 'rose',
    label: 'Rose',
    hex: '#e5487d',
    swatch: 'bg-rose-500',
    avatar: 'bg-rose-500/12 text-rose-600 dark:text-rose-300',
  },
  {
    id: 'slate',
    label: 'Slate',
    hex: '#5b6472',
    swatch: 'bg-slate-500',
    avatar: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
  },
];

export function getAccent(id: AgentAccent): AccentOption {
  return agentAccents.find((accent) => accent.id === id) ?? agentAccents[0]!;
}

export const aiAgents: AiAgent[] = [
  {
    id: 'agent_support',
    name: 'Support Assistant',
    description: 'Answers product, shipping, and returns questions on the storefront.',
    status: 'active',
    model: 'Claude Sonnet 5',
    modelId: 'claude-sonnet-5',
    temperature: 0.3,
    systemPrompt:
      'You are the support assistant for Harris Luxury Realty. Answer questions about listings, viewings, financing, and policies using only the connected knowledge base. Be warm, concise, and professional. If you are unsure or a request needs a human, offer to connect the customer with the team instead of guessing.',
    greeting: "Hi! I'm the Harris Luxury Realty assistant. How can I help you today?",
    suggestedQuestions: [
      'What are your current listings?',
      'How do I schedule a viewing?',
      'What financing options do you offer?',
    ],
    knowledgeSourceIds: ['src_site', 'src_help', 'src_policies'],
    widget: {
      accent: '#7c5cff',
      position: 'right',
      launcherLabel: 'Chat with us',
      showBranding: true,
    },
    conversations: 2841,
    resolutionRate: 0.89,
    initials: 'SA',
    accent: 'violet',
    updatedAt: '2 hours ago',
  },
  {
    id: 'agent_sales',
    name: 'Sales Concierge',
    description: 'Recommends properties and captures qualified buyer leads.',
    status: 'active',
    model: 'Claude Sonnet 5',
    modelId: 'claude-sonnet-5',
    temperature: 0.6,
    systemPrompt:
      'You are a sales concierge for Harris Luxury Realty. Help prospective buyers discover properties that match their budget, location, and lifestyle. Ask thoughtful qualifying questions, highlight standout features, and capture the visitor’s name and email when they show strong interest so an agent can follow up.',
    greeting: 'Looking for your next home? I can help you find the perfect match.',
    suggestedQuestions: [
      'Show me waterfront properties',
      'What can I get for $2M?',
      'Book a private tour',
    ],
    knowledgeSourceIds: ['src_site', 'src_products'],
    widget: {
      accent: '#12a670',
      position: 'right',
      launcherLabel: 'Find a home',
      showBranding: true,
    },
    conversations: 612,
    resolutionRate: 0.81,
    initials: 'SC',
    accent: 'emerald',
    updatedAt: 'Yesterday',
  },
  {
    id: 'agent_ops',
    name: 'Closing Coordinator',
    description: 'Handles paperwork status and closing-timeline questions.',
    status: 'draft',
    model: 'Claude Haiku 4.5',
    modelId: 'claude-haiku-4-5',
    temperature: 0.2,
    systemPrompt:
      'You help clients track the status of their closing paperwork and answer questions about the closing timeline for Harris Luxury Realty. Stay precise and reassuring. Never invent dates or document statuses — if the information is not in the knowledge base, tell the client you will check with their coordinator.',
    greeting: 'Hi there — need an update on your closing? I can help.',
    suggestedQuestions: ['What documents do I still need?', 'When is my closing date?'],
    knowledgeSourceIds: ['src_policies'],
    widget: {
      accent: '#2f7bf6',
      position: 'right',
      launcherLabel: 'Closing help',
      showBranding: true,
    },
    conversations: 0,
    resolutionRate: 0,
    initials: 'CC',
    accent: 'blue',
    updatedAt: '4 days ago',
  },
];

export function getAgentById(id: string): AiAgent | undefined {
  return aiAgents.find((agent) => agent.id === id);
}

/** Starting point for the "create agent" flow. */
export const draftAgentTemplate: Omit<
  AiAgent,
  'id' | 'conversations' | 'resolutionRate' | 'updatedAt'
> = {
  name: '',
  description: '',
  status: 'draft',
  model: 'Claude Sonnet 5',
  modelId: defaultModelId,
  temperature: 0.4,
  systemPrompt:
    'You are a helpful, friendly assistant for [Company]. Answer customer questions accurately using only the connected knowledge base. Keep replies concise and on-brand. If you don’t know the answer, say so and offer to connect the customer with a human.',
  greeting: 'Hi! How can I help you today?',
  suggestedQuestions: ['What are your hours?', 'How do I get started?', 'Talk to a human'],
  knowledgeSourceIds: [],
  widget: {
    accent: '#7c5cff',
    position: 'right',
    launcherLabel: 'Chat with us',
    showBranding: true,
  },
  initials: 'NA',
  accent: 'violet',
};

// ── Knowledge base ─────────────────────────────────────────────────────
export type SourceType =
  'website' | 'pdf' | 'shopify' | 'faq' | 'sitemap' | 'notion' | 'gdrive' | 'api';

export type SourceStatus = 'ready' | 'pending' | 'training' | 'error' | 'syncing';

export type SourceCategory = 'Web' | 'Files' | 'Commerce' | 'Apps' | 'Manual';

export interface KnowledgeSource {
  id: string;
  name: string;
  type: SourceType;
  status: SourceStatus;
  documents: number;
  /** Human display of the last sync, e.g. "2h ago". */
  lastSync: string;
  description: string;
  /** Type-specific detail line — a URL, file summary, or scope. */
  detail: string;
  /** Approximate indexed size, mock string. */
  size: string;
}

export const knowledgeSources: KnowledgeSource[] = [
  {
    id: 'src_site',
    name: 'harrisluxuryrealty.com',
    type: 'website',
    status: 'ready',
    documents: 642,
    lastSync: '2h ago',
    description: 'Full marketing site — listings, neighborhoods, and about pages.',
    detail: 'https://harrisluxuryrealty.com',
    size: '4.2 MB',
  },
  {
    id: 'src_help',
    name: 'Help Center',
    type: 'website',
    status: 'ready',
    documents: 318,
    lastSync: '2h ago',
    description: 'Support articles and buyer/seller guides.',
    detail: 'https://help.harrisluxuryrealty.com',
    size: '1.8 MB',
  },
  {
    id: 'src_policies',
    name: 'Policies & Terms.pdf',
    type: 'pdf',
    status: 'ready',
    documents: 12,
    lastSync: 'Yesterday',
    description: 'Legal terms, privacy policy, and disclosures.',
    detail: '1 file · 12 pages',
    size: '320 KB',
  },
  {
    id: 'src_products',
    name: 'Shopify Catalog',
    type: 'shopify',
    status: 'syncing',
    documents: 276,
    lastSync: 'Just now',
    description: 'Products, collections, and store policies from Shopify.',
    detail: 'Products · Collections · Policies',
    size: '2.1 MB',
  },
  {
    id: 'src_faq',
    name: 'Buyer FAQ',
    type: 'faq',
    status: 'ready',
    documents: 24,
    lastSync: '3 days ago',
    description: 'Curated answers to the most common buyer questions.',
    detail: '24 question & answer pairs',
    size: '86 KB',
  },
  {
    id: 'src_sitemap',
    name: 'Blog Sitemap',
    type: 'sitemap',
    status: 'training',
    documents: 88,
    lastSync: '20m ago',
    description: 'Market insights and neighborhood spotlight articles.',
    detail: 'https://harrisluxuryrealty.com/sitemap.xml',
    size: '640 KB',
  },
  {
    id: 'src_notion',
    name: 'Team Wiki',
    type: 'notion',
    status: 'error',
    documents: 0,
    lastSync: '1h ago',
    description: 'Internal playbooks and process docs from Notion.',
    detail: 'Authorization expired — reconnect required',
    size: '—',
  },
  {
    id: 'src_api',
    name: 'Listings API',
    type: 'api',
    status: 'pending',
    documents: 0,
    lastSync: 'Never',
    description: 'Live MLS listings pulled from the internal API.',
    detail: 'https://api.harrisluxuryrealty.com/v1/listings',
    size: '—',
  },
];

export function getSourceById(id: string): KnowledgeSource | undefined {
  return knowledgeSources.find((source) => source.id === id);
}

// Catalog of source types offered in the "Add source" flow. Icons are mapped
// in the UI layer (see components/knowledge-base/source-meta) so this stays
// presentation-free.
export interface SourceTypeInfo {
  id: SourceType;
  name: string;
  description: string;
  category: SourceCategory;
  /** Short hint shown on the picker card. */
  hint: string;
}

export const sourceTypeCatalog: SourceTypeInfo[] = [
  {
    id: 'website',
    name: 'Website',
    description: 'Crawl a website and keep answers in sync with your pages.',
    category: 'Web',
    hint: 'Most popular',
  },
  {
    id: 'sitemap',
    name: 'Sitemap',
    description: 'Import every URL listed in an XML sitemap.',
    category: 'Web',
    hint: 'Bulk import',
  },
  {
    id: 'pdf',
    name: 'PDF',
    description: 'Upload PDFs, guides, and manuals for the agent to learn from.',
    category: 'Files',
    hint: 'Drag & drop',
  },
  {
    id: 'gdrive',
    name: 'Google Drive',
    description: 'Connect Drive and import docs, sheets, and slides.',
    category: 'Files',
    hint: 'OAuth',
  },
  {
    id: 'shopify',
    name: 'Shopify Products',
    description: 'Sync products, collections, blogs, pages, and policies.',
    category: 'Commerce',
    hint: 'Store data',
  },
  {
    id: 'faq',
    name: 'FAQ',
    description: 'Write question & answer pairs by hand for precise responses.',
    category: 'Manual',
    hint: 'Handwritten',
  },
  {
    id: 'notion',
    name: 'Notion',
    description: 'Import pages and databases from a Notion workspace.',
    category: 'Apps',
    hint: 'Workspace',
  },
  {
    id: 'api',
    name: 'API',
    description: 'Push documents programmatically from your own systems.',
    category: 'Apps',
    hint: 'Developer',
  },
];

export function getSourceTypeInfo(type: SourceType): SourceTypeInfo {
  return sourceTypeCatalog.find((info) => info.id === type) ?? sourceTypeCatalog[0]!;
}

// ── Knowledge base activity ────────────────────────────────────────────
export type KbActivityKind =
  'source_added' | 'pdf_uploaded' | 'website_connected' | 'faq_updated' | 'sync' | 'error';

export interface KbActivity {
  id: string;
  kind: KbActivityKind;
  title: string;
  meta: string;
  time: string;
}

export const knowledgeActivity: KbActivity[] = [
  {
    id: 'kb1',
    kind: 'sync',
    title: 'Shopify Catalog sync started',
    meta: '276 documents',
    time: 'Just now',
  },
  {
    id: 'kb2',
    kind: 'error',
    title: 'Team Wiki failed to sync',
    meta: 'Notion authorization expired',
    time: '1h ago',
  },
  {
    id: 'kb3',
    kind: 'faq_updated',
    title: 'Buyer FAQ updated',
    meta: '3 answers edited',
    time: '3 days ago',
  },
  {
    id: 'kb4',
    kind: 'pdf_uploaded',
    title: 'Policies & Terms.pdf uploaded',
    meta: '12 pages · 320 KB',
    time: 'Yesterday',
  },
  {
    id: 'kb5',
    kind: 'website_connected',
    title: 'Help Center connected',
    meta: '318 pages indexed',
    time: '2 days ago',
  },
  {
    id: 'kb6',
    kind: 'source_added',
    title: 'harrisluxuryrealty.com added',
    meta: 'Website source',
    time: '5 days ago',
  },
];

// ── Knowledge documents (for the source details view) ──────────────────
export interface KnowledgeDocument {
  id: string;
  title: string;
  path: string;
  tokens: number;
  updated: string;
}

const sampleDocuments: KnowledgeDocument[] = [
  { id: 'doc1', title: 'Homepage', path: '/', tokens: 1240, updated: '2h ago' },
  { id: 'doc2', title: 'Featured Listings', path: '/listings', tokens: 3820, updated: '2h ago' },
  {
    id: 'doc3',
    title: 'Neighborhood Guide',
    path: '/neighborhoods',
    tokens: 2610,
    updated: '2h ago',
  },
  { id: 'doc4', title: 'About Harris Luxury', path: '/about', tokens: 980, updated: '2h ago' },
  {
    id: 'doc5',
    title: 'Financing Options',
    path: '/financing',
    tokens: 1750,
    updated: 'Yesterday',
  },
  { id: 'doc6', title: 'Schedule a Viewing', path: '/contact', tokens: 620, updated: 'Yesterday' },
  { id: 'doc7', title: 'Seller Resources', path: '/sell', tokens: 2140, updated: '3 days ago' },
  { id: 'doc8', title: 'Buyer FAQ', path: '/faq', tokens: 1890, updated: '3 days ago' },
];

/** Deterministic slice of sample documents sized to the source. */
export function documentsForSource(source: KnowledgeSource): KnowledgeDocument[] {
  const count = Math.min(source.documents, sampleDocuments.length);
  return sampleDocuments.slice(0, count);
}

// ── Conversations ──────────────────────────────────────────────────────
export type ConversationStatus = 'resolved' | 'open' | 'escalated';
export type Channel = 'Web widget' | 'Email' | 'WhatsApp';

export interface ConversationSummary {
  id: string;
  visitor: string;
  preview: string;
  channel: Channel;
  status: ConversationStatus;
  time: string;
  initials: string;
}

export const conversationsList: ConversationSummary[] = [
  {
    id: 'c_1',
    visitor: 'Jordan Blake',
    preview: 'Do you ship to Canada and how long does it take?',
    channel: 'Web widget',
    status: 'resolved',
    time: '4m ago',
    initials: 'JB',
  },
  {
    id: 'c_2',
    visitor: 'Priya Nair',
    preview: 'I need to change the address on order #10482.',
    channel: 'Email',
    status: 'open',
    time: '22m ago',
    initials: 'PN',
  },
  {
    id: 'c_3',
    visitor: 'Marcus Lee',
    preview: 'The discount code from your newsletter isn’t working.',
    channel: 'Web widget',
    status: 'resolved',
    time: '1h ago',
    initials: 'ML',
  },
  {
    id: 'c_4',
    visitor: 'Sofia Romano',
    preview: 'This is my third time asking for a refund — very frustrated.',
    channel: 'WhatsApp',
    status: 'escalated',
    time: '2h ago',
    initials: 'SR',
  },
  {
    id: 'c_5',
    visitor: 'Daniel Okafor',
    preview: 'Which mattress is best for back pain?',
    channel: 'Web widget',
    status: 'resolved',
    time: '3h ago',
    initials: 'DO',
  },
];

// ── Integrations ───────────────────────────────────────────────────────
export interface Integration {
  id: string;
  name: string;
  description: string;
  category: string;
  connected: boolean;
  initials: string;
}

export const integrations: Integration[] = [
  {
    id: 'shopify',
    name: 'Shopify',
    description: 'Sync products, orders, and customers.',
    category: 'Commerce',
    connected: true,
    initials: 'Sh',
  },
  {
    id: 'slack',
    name: 'Slack',
    description: 'Get conversation alerts in your channels.',
    category: 'Messaging',
    connected: true,
    initials: 'Sl',
  },
  {
    id: 'zendesk',
    name: 'Zendesk',
    description: 'Hand off escalations to human agents.',
    category: 'Support',
    connected: false,
    initials: 'Ze',
  },
  {
    id: 'hubspot',
    name: 'HubSpot',
    description: 'Push captured leads into your CRM.',
    category: 'CRM',
    connected: false,
    initials: 'Hu',
  },
  {
    id: 'gmail',
    name: 'Gmail',
    description: 'Answer support email automatically.',
    category: 'Email',
    connected: false,
    initials: 'Gm',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    description: 'Support customers on WhatsApp Business.',
    category: 'Messaging',
    connected: false,
    initials: 'Wa',
  },
];

// ── Billing ────────────────────────────────────────────────────────────
export interface Invoice {
  id: string;
  number: string;
  date: string;
  amount: string;
  status: 'Paid' | 'Due';
}

export const invoices: Invoice[] = [
  { id: 'in_4', number: 'INV-2026-004', date: 'Jul 1, 2026', amount: '$199.00', status: 'Paid' },
  { id: 'in_3', number: 'INV-2026-003', date: 'Jun 1, 2026', amount: '$199.00', status: 'Paid' },
  { id: 'in_2', number: 'INV-2026-002', date: 'May 1, 2026', amount: '$199.00', status: 'Paid' },
  { id: 'in_1', number: 'INV-2026-001', date: 'Apr 1, 2026', amount: '$199.00', status: 'Paid' },
];

export const currentPlan = {
  name: 'Growth',
  price: '$199',
  interval: 'mo',
  tokensUsed: 1_240_000,
  tokenLimit: 2_000_000,
  seats: 5,
  renews: 'Aug 1, 2026',
};
