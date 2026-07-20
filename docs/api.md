# API Reference

All routes are hosted by the `dashboard` app under `/api`. Unless noted, request
and response bodies are JSON. Errors follow a consistent shape:

```json
{ "error": "Human-readable message", "code": "FORBIDDEN" }
```

`code` is one of `BAD_REQUEST` (400), `UNAUTHORIZED` (401),
`PLAN_LIMIT_EXCEEDED` (402), `FORBIDDEN` (403), `NOT_FOUND` (404),
`CONFLICT` (409), `RATE_LIMITED` (429), `INTERNAL` (500). Rate-limited responses
include a `Retry-After` header. Every response carries an `x-request-id`
correlation id.

## Route categories

| Category           | Auth                          | CSRF-gated | Notes                          |
| ------------------ | ----------------------------- | ---------- | ------------------------------ |
| Internal (console) | Operator (RBAC)               | Yes        | Called by the dashboard UI     |
| Widget             | Public embed key              | No         | CORS `*`, per-key rate limited |
| MCP                | `Authorization: Bearer <key>` | No         | JSON-RPC over Streamable HTTP  |
| Webhooks           | HMAC-SHA256                   | No         | Shopify/billing/GDPR           |
| Ops                | `METRICS_TOKEN` (metrics)     | No         | Health/metrics/CSP report      |

---

## Ops

### `GET /api/health`

Readiness probe (default) or liveness with `?probe=liveness`.

- **Readiness** checks the database (critical) plus LLM/cache/storage config.
  Returns `200 {status:"ok", …}` or `503 {status:"degraded", …}` so load
  balancers stop routing when a hard dependency is down.
- **Liveness** (`?probe=liveness`) is dependency-free and always `200` while the
  process is up.

### `GET /api/metrics`

Metrics for scraping. JSON by default; `?format=prometheus` for text exposition
(counters, gauges, histograms with `_bucket`/`_sum`/`_count`). Guarded by
`Authorization: Bearer <METRICS_TOKEN>` when the token is set (constant-time compare).

### `POST /api/csp-report`

Browser CSP violation collector (204). Referenced by the CSP `report-uri`.

### `POST /api/client-error`

Sink for browser error-boundary reports (204). Rate-limited, size-bounded;
routes into the same `captureError` pipeline as server errors.

---

## Chat (console playground)

### `POST /api/chat`

Grounded streaming answer over **Server-Sent Events**. Rate limited per client IP.

```json
{ "message": "…", "conversationId": "…?", "model": "…?", "developer": false, "agent": {} }
```

### `GET /api/chat/models`

List selectable chat models + which providers have live credentials. Cacheable.

### Conversations

- `GET /api/chat/conversations` — list (cursor pagination in the repository).
- `POST /api/chat/conversations` — create.
- `GET /api/chat/conversations/{id}` — conversation + recent messages (capped at
  the 500 most recent, chronological; `truncated` flag when capped).
- `PATCH /api/chat/conversations/{id}` — update (e.g. title, clear).
- `DELETE /api/chat/conversations/{id}` — delete.
- `GET /api/chat/conversations/{id}/export` — export a transcript.

---

## Knowledge base _(RBAC: `knowledge:manage` on mutations)_

- `POST /api/knowledge-base/crawl` — start a website crawl. `{ url, maxDepth?, maxPages? }` → `202 {jobId}`.
- `GET /api/knowledge-base/crawl/{jobId}` — crawl status.
- `POST /api/knowledge-base/upload` — multipart PDF upload (field `file`, ≤ 25 MB).
- `GET /api/knowledge-base/uploads` — list uploaded files.
- `POST /api/knowledge-base/uploads/{id}` — re-index. `DELETE` — delete.
- `POST /api/knowledge-base/search` — run the hybrid retrieval pipeline. `{ query, options? }`.

---

## Shopify sync _(RBAC: `knowledge:manage`)_

- `GET /api/shopify/sync?jobId=` — job status, or list recent syncs.
- `POST /api/shopify/sync` — start a catalog sync. `{ types?, incremental? }` → `202 {jobId}`.

---

## Billing _(RBAC: `billing:manage` on mutations)_

- `GET /api/billing` — current plan/subscription state.
- `POST /api/billing/subscribe` — start/change plan. `{ plan }` → confirmation URL or immediate activation.
- `GET /api/billing/callback` — post-approval activation (Shopify redirect).
- `POST /api/billing/cancel` — cancel. `{ immediate? }`.

---

## API keys (MCP) _(RBAC: `apikeys:manage`)_

- `GET /api/mcp/keys` — list key metadata.
- `POST /api/mcp/keys` — create a key (raw value returned once). Rate limited.
- `DELETE /api/mcp/keys/{id}` — revoke.

---

## Analytics _(read)_

- `GET /api/analytics?days=&granularity=` — full overview (tokens, cost, latency
  p95, resolution, top questions/products, coverage, series + deltas).
- `GET /api/analytics/export?format=` — CSV/JSON export.

---

## Widget (public, CORS `*`)

- `GET /api/widget/config?key=cbp_pub_…` — public bootstrap config (CDN-cacheable).
- `POST /api/widget/chat` — public chat (SSE). `{ key, message, conversationId?, visitorId? }`.
  Two-tier per-IP + per-visitor rate limits; enforces the plan's monthly message limit.
- `GET /api/widget/conversations/{id}` — fetch a widget conversation.
- `GET/PATCH/POST /api/widget/settings` _(RBAC: `widget:manage` on writes)_ — read/update config, rotate embed key.

---

## MCP

### `POST /api/mcp`

Model Context Protocol endpoint (Streamable HTTP, JSON-RPC). Requires
`Authorization: Bearer <api key>`. Per-key rate limited. See [mcp.md](./mcp.md).

---

## Webhooks (HMAC-verified)

- `POST /api/shopify/webhooks` — catalog change topics → knowledge-base sync.
- `POST /api/billing/webhooks` — `app_subscriptions/update`.
- `POST /api/gdpr` — `customers/data_request`, `customers/redact`, `shop/redact`.

All verify `X-Shopify-Hmac-Sha256` against the raw body with a constant-time
compare; invalid signatures return `401`.
