# Developer Guide

## Prerequisites

- **Node ≥ 20** (repo uses 22 — `.nvmrc`). Enable pnpm: `corepack enable`.
- **Docker** for local Postgres (pgvector) + Redis + MinIO.

## First-time setup

```bash
pnpm install
cp .env.example .env          # fill ANTHROPIC_API_KEY etc. (placeholders boot in offline mode)
pnpm docker:up                # Postgres + Redis + MinIO
pnpm db:generate && pnpm db:setup
pnpm dev                      # all apps in watch mode
```

| Service        | URL                                           |
| -------------- | --------------------------------------------- |
| Dashboard      | http://localhost:3000                         |
| Shopify app    | https://localhost:3001                        |
| Widget harness | http://localhost:5173                         |
| MinIO console  | http://localhost:9001 (minioadmin/minioadmin) |

## Monorepo layout

Turborepo + pnpm workspaces. `apps/*` are thin delivery layers; `packages/*`
hold all logic; `tooling/*` share build config. See
[architecture.md](./architecture.md) for the package graph and dependency rules.

Target one workspace with `--filter`:

```bash
pnpm --filter @chatbot-pro/dashboard dev
pnpm --filter @chatbot-pro/core test
```

## Everyday commands

| Command              | Purpose                                               |
| -------------------- | ----------------------------------------------------- |
| `pnpm dev`           | Run all apps                                          |
| `pnpm build`         | Build everything                                      |
| `pnpm lint`          | ESLint (0 warnings enforced)                          |
| `pnpm typecheck`     | `tsc --noEmit` across the repo                        |
| `pnpm test`          | Vitest (per-package, turbo-cached)                    |
| `pnpm test:coverage` | Aggregate run with v8 coverage → `coverage/`          |
| `pnpm test:e2e`      | Playwright (needs a running app + `test:e2e:install`) |
| `pnpm format`        | Prettier write                                        |
| `pnpm db:studio`     | Prisma Studio                                         |

## Conventions

- **TypeScript strict**, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`.
  Don't assign `undefined` to optional fields — spread conditionally:
  `...(x ? { key: x } : {})`.
- **Imports** are ordered (builtin → external → internal → parent → sibling →
  index → type) with blank lines between groups; `eslint --fix` sorts them.
- **Env**: never read `process.env` for a new required value without adding it to
  the Zod schema **and** `turbo.json` `globalEnv` (the turbo ESLint rule enforces
  the latter) **and** `.env.example`.
- **Errors**: throw the typed errors from `@chatbot-pro/shared/errors`; in routes
  map them with `handleApiError` (never leak internals).
- **Logging**: use the structured logger / `routeLogger`, not `console.*`. Route
  catch blocks call `reportRouteError(route, error, request)`.
- **Data access** lives in `packages/core` (or lower); apps must not import
  `@chatbot-pro/database` directly.

## Adding an API route (checklist)

1. Put business logic in `packages/core/<area>`, not the route.
2. For internal mutations, gate with `guard('<permission>')`.
3. Rate-limit sensitive/public routes with `enforceRateLimit`.
4. Wrap the handler body in `try/catch` → `handleApiError` / `reportRouteError`.
5. Set `runtime = 'nodejs'` and `dynamic = 'force-dynamic'` for DB/LLM routes.
6. Add `Cache-Control` on stable public GETs.

## Testing

- **Unit/integration**: Vitest, colocated `*.test.ts`. Pure logic (CSRF/CSP,
  rate limiting, error mapping, HMAC, RBAC, metrics) is unit-tested without a DB.
  Extract testable logic into pure modules (see `server/security.ts`) rather than
  importing `next/server` into tests.
- **Coverage**: `pnpm test:coverage` (config: `vitest.root.mts`).
- **E2E**: `pnpm test:e2e:install` once, then `pnpm test:e2e` against
  `E2E_BASE_URL` (defaults to `http://localhost:3000`). Specs in `e2e/`.
- **Load**: k6 scripts in `load/` — see [`load/README.md`](../load/README.md).

## Database changes

1. Edit `packages/database/prisma/schema.prisma`.
2. `pnpm db:generate` (regenerates the client; validates the schema).
3. `pnpm db:push` (dev) — or add a migration if you adopt `prisma migrate`.
4. If you need an index Prisma can't express (vector/FTS), add it to
   `prisma/sql/performance-indexes.sql` and run `pnpm db:indexes`.

## Git hooks

- **pre-commit** — lint-staged (ESLint `--fix` + Prettier on staged files).
- **pre-push** — `pnpm typecheck`.

Match CI locally before pushing: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test`.
