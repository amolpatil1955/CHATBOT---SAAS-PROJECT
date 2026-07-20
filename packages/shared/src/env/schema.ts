import { z } from 'zod';

/**
 * Centralized environment schema for ChatBot Pro AI.
 *
 * Every service validates the slice of variables it needs against this schema
 * at boot. Keep secrets grouped and documented so `.env.example` stays in sync.
 *
 * NOTE: This is infrastructure config, not business logic — the schema is real
 * so misconfiguration fails fast, but no service wiring is implemented yet.
 */

/** Runtime environment. */
export const nodeEnvSchema = z.enum(['development', 'test', 'production']).default('development');

/** Log verbosity, ordered least → most verbose. */
export const logLevelSchema = z
  .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace'])
  .default('info');

/**
 * Core variables shared by every runtime (server + workers).
 * Client-exposed values must be declared separately (see `clientEnvSchema`).
 */
export const serverEnvSchema = z.object({
  // ── Runtime ──────────────────────────────────────────────────────
  NODE_ENV: nodeEnvSchema,
  LOG_LEVEL: logLevelSchema,

  // ── Observability ────────────────────────────────────────────────
  METRICS_TOKEN: z
    .string()
    .min(16)
    .optional()
    .describe('Bearer token guarding /api/metrics; when unset the endpoint is open (dev only)'),
  SENTRY_DSN: z.string().url().optional().describe('Error-tracking sink DSN (Sentry-compatible)'),
  CSP_REPORT_URI: z
    .string()
    .optional()
    .describe('Where the browser POSTs CSP violation reports (defaults to /api/csp-report)'),

  // ── Access control ───────────────────────────────────────────────
  DASHBOARD_ACTOR_ROLE: z
    .enum(['OWNER', 'ADMIN', 'MEMBER'])
    .optional()
    .describe('Pins the standalone dashboard operator to a fixed RBAC role (default OWNER)'),

  // ── Datastores ───────────────────────────────────────────────────
  DATABASE_URL: z.string().url().describe('PostgreSQL connection string'),
  DIRECT_URL: z
    .string()
    .url()
    .optional()
    .describe('Direct (non-pooled) Postgres URL for migrations'),
  REDIS_URL: z.string().url().describe('Redis connection string for cache + queues'),

  // ── Object storage (MinIO / S3-compatible) ───────────────────────
  S3_ENDPOINT: z.string().url().describe('S3-compatible endpoint (MinIO in dev)'),
  S3_REGION: z.string().min(1).default('us-east-1'),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
  S3_BUCKET: z.string().min(1).default('chatbot-pro'),
  S3_FORCE_PATH_STYLE: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),

  // ── Auth / security ──────────────────────────────────────────────
  AUTH_SECRET: z.string().min(32).describe('Session/JWT signing secret (>= 32 chars)'),
  ENCRYPTION_KEY: z
    .string()
    .length(64)
    .describe('32-byte hex key for encrypting stored credentials'),

  // ── AI providers ─────────────────────────────────────────────────
  // Groq is the primary LLM and the ONLY required provider key. Anthropic and
  // OpenAI are optional — the app boots and answers on Groq without them.
  GROQ_API_KEY: z.string().min(1).describe('Groq API key (primary LLM — required)'),
  ANTHROPIC_API_KEY: z.string().min(1).optional().describe('Optional Claude provider'),
  OPENAI_API_KEY: z.string().min(1).optional().describe('Optional embeddings/fallback provider'),
  COHERE_API_KEY: z
    .string()
    .min(1)
    .optional()
    .describe('Optional re-ranking provider (Cohere Rerank)'),
  JINA_API_KEY: z.string().min(1).optional().describe('Optional re-ranking provider (Jina Rerank)'),

  // ── Website ingestion ────────────────────────────────────────────
  // Firecrawl powers website ingestion. When unset, the app uses an offline
  // fixture so the ingestion flow still works in development.
  FIRECRAWL_API_KEY: z
    .string()
    .min(1)
    .optional()
    .describe('Firecrawl API key for website ingestion (falls back to offline fixture)'),

  // ── Shopify ──────────────────────────────────────────────────────
  SHOPIFY_API_KEY: z.string().min(1),
  SHOPIFY_API_SECRET: z.string().min(1),
  SHOPIFY_APP_URL: z.string().url(),
  SHOPIFY_SCOPES: z.string().min(1).default('read_products,read_content,write_content'),
  SHOPIFY_WEBHOOK_SECRET: z.string().min(1).optional(),
});

/**
 * Public, browser-safe variables. In Next.js these must be prefixed
 * `NEXT_PUBLIC_`; the widget/Vite build exposes them via `import.meta.env`.
 */
export const clientEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().describe('Dashboard base URL'),
  NEXT_PUBLIC_WIDGET_URL: z.string().url().describe('CDN/base URL for the embeddable widget'),
  NEXT_PUBLIC_API_URL: z.string().url().describe('Public API base URL'),
});

/** Full environment (server + client) — used by the dashboard app. */
export const envSchema = serverEnvSchema.merge(clientEnvSchema);

export type ServerEnv = z.infer<typeof serverEnvSchema>;
export type ClientEnv = z.infer<typeof clientEnvSchema>;
export type Env = z.infer<typeof envSchema>;
