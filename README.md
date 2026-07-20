<div align="center">

# 🤖 ChatBot Pro AI

**Production-ready AI SaaS platform that adds a RAG-powered support assistant to any Shopify store.**

[![CI](https://github.com/your-org/chatbot-pro-ai/actions/workflows/ci.yml/badge.svg)](./.github/workflows/ci.yml)
![Turborepo](https://img.shields.io/badge/monorepo-Turborepo-blueviolet)
![pnpm](https://img.shields.io/badge/pkg-pnpm-f69220)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![License](https://img.shields.io/badge/license-UNLICENSED-lightgrey)

</div>

> **Status:** Production-hardened (Milestones 1–16 complete). Crawl → index →
> retrieve → grounded streaming chat, embeddable widget, Shopify catalog sync +
> billing, PDF ingestion, analytics, MCP server, and a full security/monitoring/
> testing/CI baseline are all implemented. See the [Roadmap](#-roadmap) and
> [`docs/`](./docs).

---

## 📚 Documentation

| Doc                                             | What it covers                                           |
| ----------------------------------------------- | -------------------------------------------------------- |
| [architecture.md](./docs/architecture.md)       | System design, package graph, data + request flow        |
| [api.md](./docs/api.md)                         | HTTP API reference (dashboard, widget, webhooks, health) |
| [security.md](./docs/security.md)               | Threat model + every control (CSP, CSRF, RBAC, HMAC…)    |
| [deployment.md](./docs/deployment.md)           | Env, database setup, build, hosting, runbook             |
| [developer-guide.md](./docs/developer-guide.md) | Local setup, workflows, conventions, testing             |
| [mcp.md](./docs/mcp.md)                         | MCP server: tools, resources, auth, client setup         |

---

## ✨ Overview

ChatBot Pro AI is a multi-tenant SaaS that lets Shopify merchants deploy an
AI assistant trained on their own content (products, docs, help center). It
combines:

- **Retrieval-Augmented Generation (RAG)** over a per-shop knowledge base
  (pgvector), answered by **Claude**.
- An **embeddable chat widget** merchants drop onto any storefront with one
  `<script>` tag.
- An **embedded Shopify admin app** for installation, configuration, and billing.
- A **management dashboard** for conversations, analytics, and content ingestion.
- **MCP** tooling so the knowledge base is queryable by any Model Context
  Protocol client.

## 🏗️ Architecture

Clean architecture with strict boundaries: **apps** are thin delivery layers;
all reusable logic lives in **packages**; **tooling** holds shared build config.

```
┌──────────────────────── apps (delivery) ────────────────────────┐
│  dashboard (Next.js 15)   widget (Vite/embed)   shopify-app (Remix) │
└───────────────┬──────────────────┬──────────────────┬────────────┘
                │                  │                  │
        ┌───────┴──────────────────┴──────────────────┴───────┐
        │                    packages (domain)                 │
        │  ui · ai · rag · crawler · mcp · shopify · database   │
        │                    shared (env/types/utils)          │
        └──────────────────────────────────────────────────────┘
                │                                     │
        ┌───────┴───────┐                     ┌───────┴───────┐
        │  PostgreSQL   │  Redis  │  MinIO    │  Claude · MCP  │
        │  (pgvector)   │ (queue) │  (S3)     │   providers    │
        └───────────────┘         └───────────┘───────────────┘
```

### Dependency rules

- Apps depend on packages, never on each other.
- `shared` depends on nothing internal (leaf). `database` depends only on `shared`.
- Domain packages (`ai`, `rag`, `crawler`, `mcp`, `shopify`) may depend on
  `shared`/`database` and, where noted, each other (e.g. `rag → ai`).

## 🧰 Tech stack

| Area           | Choice                                                                 |
| -------------- | ---------------------------------------------------------------------- |
| Monorepo       | Turborepo + pnpm workspaces                                            |
| Language       | TypeScript (strict, `noUncheckedIndexedAccess`)                        |
| Dashboard      | Next.js 15 (App Router, React 19, Turbopack)                           |
| Widget         | Vite 6 → single self-contained IIFE bundle                             |
| Shopify app    | Remix + Shopify App Remix + Polaris + App Bridge                       |
| UI             | Tailwind CSS v4 + ShadCN UI                                            |
| Database       | PostgreSQL + Prisma 6 + pgvector                                       |
| Cache / queues | Redis                                                                  |
| Object storage | MinIO (dev) / S3 (prod)                                                |
| AI             | Anthropic Claude, MCP                                                  |
| Validation     | Zod (env + boundaries)                                                 |
| Quality        | ESLint 9 (flat) · Prettier · Husky · lint-staged                       |
| Testing        | Vitest (unit/integration) · Playwright (e2e) · k6 (load)               |
| Observability  | Structured JSON logs · in-process metrics (Prometheus) · health probes |
| CI             | GitHub Actions (lint · typecheck · format · test · build · CodeQL)     |

## 📂 Repository layout

```
chatbot-pro-ai/
├── apps/
│   ├── dashboard/       # Next.js 15 management dashboard
│   ├── widget/          # Embeddable chat widget (Vite)
│   └── shopify-app/     # Embedded Shopify admin app (Remix)
├── packages/
│   ├── shared/          # Env (Zod), types, constants, errors, logger, rbac, observability
│   ├── database/        # Prisma schema + client singleton (pgvector)
│   ├── ui/              # Tailwind v4 + ShadCN component library
│   ├── ai/              # LLM provider abstraction (Claude/OpenAI/grounded) + prompts
│   ├── rag/             # Chunking · embeddings · vector store · re-ranking · PDF
│   ├── search/          # Hybrid retrieval (pgvector + FTS) + fusion
│   ├── crawler/         # Robots-aware fetch · parse · sitemap discovery
│   ├── conversation/    # Conversation + message repository, memory/summary
│   ├── agent/           # Grounded streaming chat orchestration (rate limit, safety)
│   ├── events/          # In-process event bus
│   ├── jobs/            # Background job queue
│   ├── core/            # Application/use-case layer (apps depend on this)
│   ├── mcp/             # Model Context Protocol server + tools
│   ├── shopify/         # Admin API client · webhooks (HMAC) · catalog sync · billing
│   ├── widget-sdk/      # Widget runtime (shadow DOM) — see apps/widget
│   └── widget-react/    # React bindings for the widget
├── tooling/
│   ├── typescript-config/  # Shared tsconfig bases
│   ├── eslint-config/      # Shared ESLint flat presets
│   └── tailwind-config/    # Shared Tailwind v4 theme + PostCSS
├── docker/                 # Local infra init scripts
├── .github/workflows/      # CI
├── docker-compose.yml      # Postgres · Redis · MinIO
├── turbo.json · pnpm-workspace.yaml
└── .env.example
```

## 🚀 Getting started

### Prerequisites

- **Node.js ≥ 20** (see [`.nvmrc`](./.nvmrc) → 22)
- **pnpm ≥ 9** — `corepack enable && corepack prepare pnpm@latest --activate`
- **Docker** (for Postgres, Redis, MinIO)

### Setup

```bash
# 1. Install dependencies
pnpm install

# 2. Configure environment
cp .env.example .env        # then fill in ANTHROPIC_API_KEY, Shopify keys, etc.

# 3. Start infrastructure (Postgres + Redis + MinIO)
pnpm docker:up

# 4. Generate the Prisma client, apply the schema, and create vector/FTS indexes
pnpm db:generate
pnpm db:setup

# 5. Run everything in dev
pnpm dev
```

| Service       | URL                                             |
| ------------- | ----------------------------------------------- |
| Dashboard     | http://localhost:3000                           |
| Shopify app   | https://localhost:3001 (via `shopify app dev`)  |
| Widget        | http://localhost:5173 (dev harness)             |
| MinIO console | http://localhost:9001 (minioadmin / minioadmin) |

## 📜 Scripts

Run from the repo root; Turborepo fans out across workspaces.

| Command               | Description                                    |
| --------------------- | ---------------------------------------------- |
| `pnpm dev`            | Run all apps in watch mode                     |
| `pnpm build`          | Build every package and app                    |
| `pnpm lint`           | ESLint across the monorepo (0 warnings in CI)  |
| `pnpm typecheck`      | `tsc --noEmit` everywhere                      |
| `pnpm format`         | Prettier write                                 |
| `pnpm test`           | Run unit/integration test suites (Vitest)      |
| `pnpm test:coverage`  | Aggregate test run with v8 coverage            |
| `pnpm test:e2e`       | Playwright end-to-end smoke (needs a live app) |
| `pnpm audit`          | Dependency CVE scan (high+)                    |
| `pnpm db:generate`    | Generate the Prisma client                     |
| `pnpm db:push`        | Push the schema to the database                |
| `pnpm db:setup`       | Push schema + create pgvector/FTS indexes      |
| `pnpm db:studio`      | Open Prisma Studio                             |
| `pnpm docker:up/down` | Start/stop local infrastructure                |

Target a single workspace with a filter:

```bash
pnpm --filter @chatbot-pro/dashboard dev
pnpm --filter @chatbot-pro/ui ui:add dialog   # add a ShadCN component
```

## 🔐 Environment

All configuration is validated at boot against the Zod schema in
[`packages/shared/src/env/schema.ts`](./packages/shared/src/env/schema.ts).
A misconfigured deploy fails fast with a readable list of problems instead of a
runtime crash. Keep [`.env.example`](./.env.example) in sync with the schema.

## 🧪 Quality gates

- **Pre-commit** (Husky + lint-staged): ESLint `--fix` + Prettier on staged files.
- **Pre-push**: full `pnpm typecheck`.
- **CI** ([`ci.yml`](./.github/workflows/ci.yml)): format check → lint → typecheck,
  a test job with coverage, and a full production build — on every PR.
- **Security** ([`security.yml`](./.github/workflows/security.yml)): CodeQL,
  `pnpm audit`, and dependency review.
- **E2E** ([`e2e.yml`](./.github/workflows/e2e.yml)): Playwright smoke against a
  Postgres-backed instance (on-demand + nightly).

See [`docs/security.md`](./docs/security.md) for the full control matrix.

## 🗺️ Roadmap

All milestones complete and verified (zero TS errors, zero ESLint warnings,
green build + tests):

- [x] **M1–M5** — Foundation, merchant onboarding, dashboard, website crawler
- [x] **M6–M7** — RAG pipeline (chunking, embeddings, pgvector) + hybrid retrieval
- [x] **M8–M9** — Grounded streaming chat (Claude) + agent orchestration
- [x] **M10** — Embeddable customer widget (shadow DOM)
- [x] **M11–M12** — Shopify catalog sync + PDF ingestion
- [x] **M13–M14** — Production analytics + Shopify billing
- [x] **M15** — MCP server (search tools, resources, prompts)
- [x] **M16** — Production hardening (security, monitoring, performance, testing, CI/CD, docs, App Store readiness)

## 📄 License

UNLICENSED — proprietary. All rights reserved.
