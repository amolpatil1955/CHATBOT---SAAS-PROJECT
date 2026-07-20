/**
 * Pure security-policy logic shared by the edge middleware. Kept free of
 * `next/server` so it is directly unit-testable: the middleware wires these
 * decisions to real requests/responses.
 */

export const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** Cross-origin endpoints that must NOT be CSRF-gated (they authenticate themselves or accept browser reports). */
export const PUBLIC_API_PREFIXES = [
  '/api/widget',
  '/api/mcp',
  '/api/shopify/webhooks',
  '/api/billing/webhooks',
  '/api/gdpr',
  '/api/csp-report',
];

/** Where the browser POSTs CSP violation reports. */
export const CSP_REPORT_URI = process.env.CSP_REPORT_URI ?? '/api/csp-report';

export function isPublicApi(pathname: string): boolean {
  return PUBLIC_API_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Paths reachable WITHOUT a dashboard session: the login page + auth endpoints,
 * self-authenticating public APIs (widget/mcp/webhooks — own key/HMAC), ops
 * probes (own token), the client-error beacon, and public legal pages.
 */
const AUTH_EXEMPT_PREFIXES = [
  ...PUBLIC_API_PREFIXES,
  '/login',
  '/api/auth',
  '/api/health',
  '/api/metrics',
  '/api/client-error',
  '/privacy',
  '/terms',
];

export function isAuthExempt(pathname: string): boolean {
  return AUTH_EXEMPT_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/** Extract the host component of a URL-ish header value, or null if unparseable. */
export function hostOf(value: string | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).host;
  } catch {
    return null;
  }
}

/**
 * Decide whether an internal mutating API request should be blocked as
 * cross-origin. Browsers send `Origin` on all unsafe requests, so a genuine
 * same-origin fetch always carries it; we verify `Origin`, fall back to
 * `Referer`, and block when neither proves same-origin.
 */
export function isCrossOriginBlocked(input: {
  method: string;
  pathname: string;
  host: string | null;
  origin: string | null;
  referer: string | null;
}): boolean {
  const { method, pathname, host, origin, referer } = input;
  if (!pathname.startsWith('/api/')) return false;
  if (!MUTATING_METHODS.has(method)) return false;
  if (isPublicApi(pathname)) return false;

  const sourceHost = hostOf(origin) ?? hostOf(referer);
  return !host || !sourceHost || sourceHost !== host;
}

/** Build the nonce-based Content-Security-Policy for HTML responses. */
export function buildContentSecurityPolicy(nonce: string, reportUri = CSP_REPORT_URI): string {
  return [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: https:`,
    `font-src 'self' data:`,
    `connect-src 'self'`,
    `worker-src 'self' blob:`,
    `frame-ancestors 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `object-src 'none'`,
    `upgrade-insecure-requests`,
    `report-uri ${reportUri}`,
    `report-to csp-endpoint`,
  ].join('; ');
}

/** Static security headers applied to every matched response. */
export const STATIC_SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), browsing-topics=()',
  'X-DNS-Prefetch-Control': 'off',
};
