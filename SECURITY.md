# Security Policy

ChatBot Pro AI takes the security of merchant and end-customer data seriously.
This document describes how to report vulnerabilities and summarizes the
platform's security posture. Full detail lives in [`docs/security.md`](docs/security.md).

## Reporting a Vulnerability

**Please do not open a public GitHub issue for security reports.**

Email **security@chatbotpro.ai** (or the maintainer at
frank@harrisluxuryrealty.com) with:

- A description of the issue and its impact
- Steps to reproduce (proof-of-concept if available)
- Affected component / route / package and version

We aim to acknowledge reports within **2 business days** and to provide a
remediation timeline within **7 business days**. Please give us a reasonable
window to remediate before any public disclosure. We are happy to credit
reporters who follow coordinated disclosure.

## Supported Versions

The `main` branch is the only supported version during pre-1.0 development.

## Security Controls (summary)

| Area              | Control                                                                          |
| ----------------- | -------------------------------------------------------------------------------- |
| Transport         | HSTS (prod), `upgrade-insecure-requests`                                         |
| Content injection | Nonce-based CSP with `strict-dynamic`, violation reporting to `/api/csp-report`  |
| Clickjacking      | `frame-ancestors 'none'` + `X-Frame-Options: DENY` (standalone dashboard)        |
| CSRF              | Same-origin enforcement (Origin/Referer) on internal mutating routes             |
| AuthZ             | Role-based access control (`@chatbot-pro/shared/rbac`) enforced in API routes    |
| Webhooks          | HMAC-SHA256 verification with constant-time compare (Shopify + billing + GDPR)   |
| Secrets           | Zod-validated env at boot (`instrumentation.ts`), fail-fast on misconfig         |
| Rate limiting     | Per-IP / per-key sliding-window limits on chat, widget, MCP, and mutating routes |
| Data privacy      | GDPR customer/shop data-request + redaction webhooks                             |
| Supply chain      | Dependabot, weekly `pnpm audit`, CodeQL, dependency-review on PRs                |

## Automated Scanning

- **CodeQL** — static analysis on every push/PR and weekly (`.github/workflows/security.yml`)
- **pnpm audit** — production-dependency CVE gate in CI (fails on high/critical)
- **Dependency review** — flags risky dependency changes on pull requests
- **Dependabot** — grouped weekly dependency + GitHub Actions updates
