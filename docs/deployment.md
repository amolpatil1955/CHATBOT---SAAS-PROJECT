# Deployment

How to configure, build, and run ChatBot Pro AI in production.

## Prerequisites

- **Node.js ≥ 20** (repo targets 22 via `.nvmrc`), **pnpm ≥ 9**.
- **PostgreSQL 14+ with the `pgvector` extension** (the `pgvector/pgvector` image
  works out of the box). The health probe treats the DB as a hard dependency.
- **Redis** — declared in config and used for cache/queues/rate-limit once
  wired for horizontal scale (see [Scaling](#scaling)); optional single-node.
- **S3-compatible object storage** (MinIO in dev) for PDF uploads.
- LLM provider key (`ANTHROPIC_API_KEY`) — the app runs in an offline grounded
  fallback mode without one, useful for CI/preview.

## Environment

Copy `.env.example` → `.env` and fill every **required** variable. Config is
validated at boot against
[`packages/shared/src/env/schema.ts`](../packages/shared/src/env/schema.ts); a
missing/invalid value crashes the process with a readable list — by design.

Required: `DATABASE_URL`, `REDIS_URL`, `S3_*`, `AUTH_SECRET` (≥32),
`ENCRYPTION_KEY` (64 hex), `ANTHROPIC_API_KEY`, `SHOPIFY_API_KEY/SECRET/APP_URL`,
`NEXT_PUBLIC_APP_URL/API_URL/WIDGET_URL`.

Recommended in production: `METRICS_TOKEN` (≥16, else `/api/metrics` is open),
`SHOPIFY_WEBHOOK_SECRET` (else webhooks are rejected), `SENTRY_DSN` (error sink),
`LOG_LEVEL`. Boot logs warn when the first two are missing in production.

## Database setup

```bash
pnpm db:generate                 # Prisma client
pnpm db:setup                    # push schema + create pgvector HNSW & FTS GIN indexes
# or, granularly:
pnpm --filter @chatbot-pro/database db:push
pnpm --filter @chatbot-pro/database db:indexes
```

`db:indexes` applies
[`performance-indexes.sql`](../packages/database/prisma/sql/performance-indexes.sql)
(idempotent) — it must run after every schema push so the vector KNN and
full-text searches use indexes rather than sequential scans.

## Build & run

```bash
pnpm install --frozen-lockfile
pnpm db:generate
pnpm build                       # turbo builds every package + app
pnpm --filter @chatbot-pro/dashboard start   # next start on :3000
```

For a lean container image, set `BUILD_STANDALONE=true` before building the
dashboard to emit Next's standalone server output (off by default so local
Windows builds don't hit the symlink-tracing step):

```bash
BUILD_STANDALONE=true pnpm --filter @chatbot-pro/dashboard build
```

## Hosting topology

- **`dashboard`** (Next.js) — hosts the console UI **and** the public API
  (`/api/*`): widget, MCP, webhooks, health, metrics. Deploy behind a proxy that
  sets `x-forwarded-for` (used for rate-limit keying).
- **`shopify-app`** (Remix) — the embedded admin app registered in the Partner
  Dashboard. Point `application_url` at its host.
- **`widget`** — the built IIFE (`apps/dashboard/public/widget/…`) is served as a
  static, immutable, `nosniff` asset with permissive CORS.

## Webhooks & Shopify

Register the compliance + operational webhooks in `apps/shopify-app/shopify.app.toml`
(or the Partner Dashboard) and ensure their URLs reach the `dashboard` API:
`customers/data_request`, `customers/redact`, `shop/redact`,
`app_subscriptions/update`, and catalog topics. See the App Store readiness
checklist ([`docs/app-store-checklist.md`](./app-store-checklist.md)).

## Observability

- **Logs** — one JSON object per line (level, time, msg, bindings), with secret/
  PII redaction. Ship stdout to your log platform. Set `LOG_LEVEL`.
- **Metrics** — `GET /api/metrics?format=prometheus` (bearer `METRICS_TOKEN`).
  Scrape it; the histograms expose latency percentiles.
- **Errors** — captured centrally; register a real sink (e.g. Sentry) via
  `setErrorSink(...)` when `SENTRY_DSN` is set. Unhandled rejections/exceptions
  are caught by the boot-time global handlers.
- **Health** — wire your orchestrator's liveness probe to
  `/api/health?probe=liveness` and readiness to `/api/health`.

## Scaling

The cache ([`core/retrieval/cache.ts`](../packages/core/src/retrieval/cache.ts) —
`CacheStore`), job queue, and rate limiter are **in-process**. For more than one
instance, provide Redis-backed implementations behind those interfaces so cache,
jobs, and rate-limit windows are shared. `REDIS_URL` is already part of the
validated env for exactly this. Until then, run a single dashboard instance (or
accept per-instance limits).

## CI/CD

- [`ci.yml`](../.github/workflows/ci.yml) — format/lint/typecheck, tests +
  coverage, and a full build on every PR (turbo-cached).
- [`security.yml`](../.github/workflows/security.yml) — CodeQL, `pnpm audit`,
  dependency review.
- [`e2e.yml`](../.github/workflows/e2e.yml) — Playwright smoke against a
  Postgres-backed instance (on-demand + nightly).

## Runbook (quick)

| Symptom                     | Check                                                   |
| --------------------------- | ------------------------------------------------------- |
| App won't boot              | Boot logs — env validation error names the bad variable |
| `/api/health` 503           | Database reachability (`checks.database`)               |
| Slow search                 | Confirm `db:indexes` ran (HNSW + FTS GIN present)       |
| Webhooks 401                | `SHOPIFY_WEBHOOK_SECRET` matches the app secret         |
| Metrics public              | Set `METRICS_TOKEN`                                     |
| Rate limits too loose/tight | Per-instance windows — see [Scaling](#scaling)          |
