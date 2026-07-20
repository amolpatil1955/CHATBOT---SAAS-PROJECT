# Architecture

ChatBot Pro AI is a multi-tenant SaaS that adds a RAG-powered support assistant
to a Shopify store. This document describes the system design, the package
graph, and how data and requests flow through it.

## Principles

1. **Clean architecture / dependency inversion.** Apps are thin delivery layers.
   All reusable behaviour lives in `packages/`. Business/use-case orchestration
   lives in `packages/core`; apps call `core`, never the database directly.
2. **Typed boundaries.** Every external input (env, HTTP body, webhook, LLM
   output) is validated with Zod or explicit whitelisting at the edge.
3. **Fail fast, degrade gracefully.** Config is validated at boot
   (`instrumentation.ts`); runtime dependency failures return typed errors and
   fall back where possible (e.g. offline grounded chat when no LLM key).
4. **Single source of truth.** The Prisma schema is the data contract; the Zod
   env schema is the config contract; `@chatbot-pro/shared/rbac` is the authz
   contract.

## Surfaces (apps)

| App           | Stack                     | Purpose                                                     |
| ------------- | ------------------------- | ----------------------------------------------------------- |
| `dashboard`   | Next.js 15 (App Router)   | Standalone SaaS console + the public widget/MCP/webhook API |
| `shopify-app` | Remix + Shopify App Remix | Embedded Shopify admin app (OAuth, session tokens, billing) |
| `widget`      | Vite → single IIFE        | Embeddable customer chat widget (shadow DOM)                |

The `dashboard` app hosts the HTTP API (`/api/*`) consumed by the widget, MCP
clients, and Shopify webhooks in addition to rendering the console UI.

## Package graph

```
apps/dashboard ─┐
apps/shopify-app ┼─▶ core ─▶ { agent, conversation, search, rag, crawler,
apps/widget ─────┘            shopify, jobs, events, ai, database }
                                        │
                    shared (env · types · errors · logger · rbac · observability)
```

- **`shared`** — leaf package; depends on nothing internal. Env validation,
  error hierarchy, structured logger, RBAC matrix, metrics/tracing/error-sink.
- **`database`** — Prisma schema + singleton client (pgvector). Depends on `shared`.
- **`ai`** — LLM/embedding provider abstraction (Claude / OpenAI / deterministic).
- **`rag`** — chunking, embeddings, vector store, re-ranking, PDF extraction.
- **`search`** — hybrid retrieval: pgvector KNN + Postgres full-text, fused + re-ranked.
- **`crawler`** — robots-aware fetch, HTML→markdown extraction, sitemap discovery.
- **`conversation`** — conversation/message repository + rolling-summary memory.
- **`agent`** — grounded streaming chat orchestration (retrieval → prompt →
  provider stream → persistence), with rate limiting, safety, circuit breaker.
- **`events` / `jobs`** — in-process event bus and background job queue.
- **`shopify`** — Admin GraphQL client, HMAC webhook verification, catalog sync,
  Billing API provider.
- **`mcp`** — Model Context Protocol server (search tools/resources/prompts).
- **`core`** — the use-case layer that composes the above into operations the
  apps call (`crawl`, `indexing`, `retrieval`, `sync`, `uploads`, `analytics`,
  `billing`, `apikeys`, `gdpr`, `widget`, `system`).

## Data model (Prisma)

Tenancy hierarchy: **Organization** (billing/tenant root) → **Store** (a
connected shop) → **User** (dashboard member with a `Role`). Content:
**Document** → **DocumentChunk** (holds the `vector(1536)` embedding).
Conversations: **Conversation** → **Message** (with full generation provenance).
Plus `ApiKey`, `Subscription`, `BillingEvent`, `CrawlJob`, `ShopifySyncJob`,
`UploadedFile`, `WidgetConfig`, and the Shopify `Session` store.

Indexes that Prisma's DSL can express live in `schema.prisma`; the pgvector HNSW
and full-text GIN indexes live in
[`packages/database/prisma/sql/performance-indexes.sql`](../packages/database/prisma/sql/performance-indexes.sql)
and are applied by `pnpm db:setup` / `pnpm db:indexes`.

## Request flow: a grounded chat turn

```
Client (widget/playground)
  → POST /api/chat  (or /api/widget/chat)
    → middleware: request-id, security headers, CSRF (internal routes)
    → rate limit (per IP / per key)
    → agent.streamChat()
        → conversation memory (recent turns + rolling summary)
        → search.hybridSearch()  → pgvector KNN + FTS → fusion → re-rank
        → prompt builder (versioned, grounded with citations)
        → ai provider stream (Claude / offline grounded fallback)
        → persist message + provenance, update rollups, record analytics
    → Server-Sent Events stream back to the client
```

## Ingestion flow

```
Crawl a site / sync Shopify catalog / upload a PDF
  → core (crawl | sync | uploads) → Document upsert
  → jobs queue → rag: chunk → embed → write DocumentChunk (+ pgvector)
  → searchable immediately via hybrid retrieval
```

## Cross-cutting concerns

- **Config** — `packages/shared/src/env`; validated at boot via the dashboard's
  `instrumentation.ts`.
- **AuthZ** — `packages/shared/src/rbac`; enforced in dashboard API routes via
  `requirePermission` / `guard` (see [security.md](./security.md)).
- **Observability** — structured logger + in-process metrics + pluggable error
  sink + request-id tracing (see [security.md](./security.md) and the health/
  metrics endpoints in [api.md](./api.md)).
- **Caching / queues / rate limiting** — in-process today, behind interfaces
  (`CacheStore`, the job queue, the rate limiter) designed to be swapped for
  Redis when scaling horizontally. See [deployment.md](./deployment.md#scaling).

## Multi-tenancy note

The embedded `shopify-app` is fully multi-tenant (one `Store`/`Organization` per
installed shop, resolved from the Shopify session). The standalone `dashboard`
currently operates as a **single-operator console** bound to one organization
(no interactive login yet); its RBAC checks are real and resolve the operator's
role, defaulting to `OWNER` (override with `DASHBOARD_ACTOR_ROLE`). Introducing
multi-user dashboard auth is the natural next step and slots in behind the
existing `resolveDashboardActor()` seam.
