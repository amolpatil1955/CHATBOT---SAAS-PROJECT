# Security

This document describes ChatBot Pro AI's threat model and the controls that
mitigate it. The public disclosure policy is in [`SECURITY.md`](../SECURITY.md).

## Assets & threat model

| Asset                         | Primary threats                                  |
| ----------------------------- | ------------------------------------------------ |
| Merchant catalog + docs (KB)  | Unauthorized read/modify, injection into prompts |
| End-customer conversation PII | Leakage, non-compliant retention (GDPR)          |
| Shopify access tokens         | Theft → full store compromise                    |
| API keys (MCP)                | Theft → knowledge-base exfiltration              |
| Billing / plan state          | Tampering to bypass limits                       |
| The chat surface              | Prompt injection, abuse/DoS, cost amplification  |

## Controls

### Transport & headers

- **HSTS** in production (`max-age=63072000; includeSubDomains; preload`).
- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: strict-origin-when-cross-origin`, a restrictive
  `Permissions-Policy`, and `X-DNS-Prefetch-Control: off` on every response.
- Applied by the edge middleware ([`apps/dashboard/src/middleware.ts`](../apps/dashboard/src/middleware.ts));
  the embed bundle gets `nosniff` + immutable caching via `next.config.ts` headers.

### Content-Security-Policy

- Per-request **nonce** CSP with `script-src 'self' 'nonce-…' 'strict-dynamic'`,
  `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`,
  `form-action 'self'`, `upgrade-insecure-requests`.
- Violations are reported to `/api/csp-report` (`report-uri` + `report-to` +
  `Reporting-Endpoints`), counted (`csp_violations_total`) and logged.
- Policy logic is pure + unit-tested in
  [`apps/dashboard/src/server/security.ts`](../apps/dashboard/src/server/security.ts).

### CSRF

Internal mutating API routes must be provably same-origin: the middleware
verifies `Origin`, falls back to `Referer`, and **rejects when neither proves
same-origin** (closing the header-omission bypass). Self-authenticating public
routes (`/api/widget`, `/api/mcp`, `/api/shopify/webhooks`,
`/api/billing/webhooks`, `/api/gdpr`, `/api/csp-report`) are exempt because they
authenticate with their own key/HMAC.

### Authorization (RBAC)

- A small explicit permission matrix keyed by `Role` (OWNER/ADMIN/MEMBER):
  [`packages/shared/src/rbac`](../packages/shared/src/rbac). `assertCan` throws a
  typed `ForbiddenError` (→ 403).
- Enforced in the dashboard via `requirePermission` / `guard`
  ([`apps/dashboard/src/server/api.ts`](../apps/dashboard/src/server/api.ts)) on
  every sensitive mutating route: API-key mint/list/revoke, billing
  subscribe/cancel, knowledge upload/crawl/reindex/delete, widget settings,
  Shopify sync.
- The acting role is resolved by `resolveDashboardActor()`; pin it with
  `DASHBOARD_ACTOR_ROLE` to run a restricted console.

### Webhook authenticity (HMAC)

Shopify, billing, and GDPR webhooks verify an HMAC-SHA256 signature over the
**raw** body with a **constant-time** compare
([`packages/shopify/src/webhooks`](../packages/shopify/src/webhooks)) before any
processing. Missing/invalid signature → 401. Fails closed if the secret is unset.

### Secret management & validation

- All config is validated at boot against the Zod schema
  ([`packages/shared/src/env/schema.ts`](../packages/shared/src/env/schema.ts))
  via the dashboard's `instrumentation.ts` — a misconfigured deploy fails fast.
- `AUTH_SECRET` ≥ 32 chars, `ENCRYPTION_KEY` exactly 64 hex chars; stored
  credentials are encrypted with `ENCRYPTION_KEY`.
- `/api/metrics` is guarded by a constant-time `METRICS_TOKEN` compare; a boot
  warning fires if it is unset in production.
- **Never commit real secrets.** `.env.example` holds placeholders only.

### Rate limiting

Per-IP / per-key sliding-window limits ([`packages/agent/src/rate-limit.ts`](../packages/agent/src/rate-limit.ts),
wrapped by `enforceRateLimit`): playground chat (per IP), widget chat (two-tier
per-IP + per-visitor so a rotated `visitorId` can't bypass), MCP (per key), and
mutating routes (key mint, upload, crawl). Denials return `429` + `Retry-After`.
In-process today — see [scaling](./deployment.md#scaling) for the Redis path.

### Prompt-injection & abuse

The agent grounds answers in retrieved context with explicit citations, applies
safety filtering on message I/O, and uses a circuit breaker around the provider.
Retrieved content is treated as data, not instructions.

### Data privacy (GDPR)

The three mandatory Shopify compliance webhooks are handled at `/api/gdpr`
(HMAC-verified): `customers/data_request`, `customers/redact`, `shop/redact`,
backed by [`packages/core/src/gdpr`](../packages/core/src/gdpr) (export + cascade
redaction). See [deployment.md](./deployment.md) for registering them.

### Supply chain

- **Dependabot** (weekly, grouped) for npm + GitHub Actions.
- **CodeQL** static analysis on every push/PR + weekly.
- **`pnpm audit`** production-dependency CVE scan (advisory) and
  **dependency-review** on PRs (hard-fails on high severity).
- All in [`.github/workflows/security.yml`](../.github/workflows/security.yml).

## Control matrix (quick reference)

| Layer        | Control                          | Where                                   |
| ------------ | -------------------------------- | --------------------------------------- |
| Network      | HSTS, security headers, CSP      | `middleware.ts`, `server/security.ts`   |
| Request      | CSRF same-origin                 | `middleware.ts`                         |
| AuthZ        | RBAC `requirePermission`/`guard` | `server/api.ts`, `shared/rbac`          |
| Webhooks     | HMAC constant-time verify        | `shopify/webhooks`                      |
| Config       | Zod env validation at boot       | `shared/env`, `instrumentation.ts`      |
| Abuse        | Rate limiting                    | `agent/rate-limit`, `server/rate-limit` |
| Privacy      | GDPR export/redact               | `core/gdpr`, `/api/gdpr`                |
| Errors       | Masked responses + capture       | `shared/errors`, `server/api.ts`        |
| Supply chain | CodeQL, audit, dependabot        | `.github/workflows`                     |

## Reporting

See [`SECURITY.md`](../SECURITY.md). Do not open public issues for vulnerabilities.
