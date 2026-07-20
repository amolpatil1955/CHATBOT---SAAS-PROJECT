# Shopify App Store Readiness Checklist

Pre-submission checklist for the embedded Shopify app (`apps/shopify-app`).
Status reflects the codebase; **operational** items require account/hosting
actions before submitting.

## OAuth & installation

- [x] Managed install / token-exchange (`unstable_newEmbeddedAuthStrategy`,
      `removeRest`) — `apps/shopify-app/app/shopify.server.ts`.
- [x] DB-backed session storage (`PrismaSessionStorage`).
- [x] `afterAuth` provisions the tenant and registers webhooks.
- [x] Scopes declared in `shopify.app.toml` (`read_products,read_content,write_content`).
- [ ] **Operational:** link the app to a real Partners app
      (`config:link`); replace `client_id` and `application_url` placeholders.

## Embedded app compliance

- [x] App Bridge React (`<AppProvider isEmbeddedApp>`, `NavMenu`, `TitleBar`).
- [x] Session-token auth via `authenticate.admin` / `authenticate.webhook`.
- [x] `entry.server.tsx` applies `addDocumentResponseHeaders` to **all**
      document responses (embedding `frame-ancestors` CSP).
- [x] Standalone dashboard is correctly non-embeddable (`frame-ancestors 'none'`).

## Billing

- [x] Shopify Billing API integration (`packages/core/src/billing`) with an
      offline fixture provider for dev/CI.
- [x] Plan catalog (Free/Starter/Pro/Business/Enterprise) with trials + limits.
- [x] Embedded billing page loads real state, lists plans, and initiates the
      Shopify charge (`apps/shopify-app/app/routes/dashboard.billing.tsx`).
- [x] `app_subscriptions/update` webhook keeps the local mirror in sync.
- [ ] **Operational:** verify the live charge → approval → activation loop in a
      development store.

## GDPR / mandatory webhooks

- [x] `customers/data_request`, `customers/redact`, `shop/redact` registered in
      `shopify.app.toml` (`[webhooks.privacy_compliance]`).
- [x] Handled by `apps/shopify-app/app/routes/webhooks.compliance.tsx`
      (SDK-verified) → `@chatbot-pro/core` GDPR use-cases.
- [x] `app/uninstalled` cleans up store data.
- [ ] **Operational:** point compliance URLs at the deployed host and confirm
      delivery with Shopify's webhook tester.

## Legal & listing

- [x] Privacy Policy page (`/privacy`).
- [x] Terms of Service page (`/terms`).
- [ ] **Operational:** have counsel review the policy templates; fill contact/
      entity placeholders (`privacy@`, `legal@`, `sales@chatbotpro.ai`).
- [ ] **Operational:** listing assets — app icon, screenshots, demo video,
      pricing details, support email/URL.

## Security & quality

- [x] HMAC-verified webhooks (constant-time), CSP, CSRF, RBAC, rate limiting,
      env validation at boot — see [security.md](./security.md).
- [x] CI green (format, lint, typecheck, tests, build); CodeQL + dependency audit.
- [x] Health/readiness + metrics endpoints for monitoring.

## Performance

- [x] pgvector HNSW + full-text GIN indexes (`pnpm db:setup`).
- [x] Bounded payloads, cache headers on stable GETs, bundle optimization.

## Final pre-submit

- [ ] Run through the full merchant journey on a development store:
      install → connect content → crawl/sync → chat in the widget → billing.
- [ ] Confirm no console/network errors in the embedded admin.
- [ ] Verify GDPR + billing webhooks deliver and are processed.
- [ ] Rotate any development secrets; ensure production env is complete
      (`METRICS_TOKEN`, `SHOPIFY_WEBHOOK_SECRET`, `SENTRY_DSN`).
