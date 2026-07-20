import { NextResponse, type NextRequest } from 'next/server';

import {
  CSP_REPORT_URI,
  STATIC_SECURITY_HEADERS,
  buildContentSecurityPolicy,
  isAuthExempt,
  isCrossOriginBlocked,
} from '@/server/security';
import { SESSION_COOKIE, verifySessionToken } from '@/server/session';

/**
 * Edge middleware: authentication gate, security headers, a nonce-based
 * Content-Security-Policy on HTML responses, and CSRF protection (same-origin
 * enforcement) for internal mutating API routes. Public, cross-origin routes
 * (widget, MCP, webhooks) authenticate with their own key/HMAC and are exempt.
 * The pure policy decisions live in `@/server/security` (unit-tested there).
 */
export async function middleware(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith('/api/');

  // ── Authentication: gate the dashboard behind a valid session ─────────
  if (!isAuthExempt(pathname)) {
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const session = await verifySessionToken(token, process.env.AUTH_SECRET ?? '');
    if (!session) {
      if (isApi) {
        return NextResponse.json(
          { error: 'Authentication required.', code: 'UNAUTHORIZED' },
          { status: 401 },
        );
      }
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('next', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // ── CSRF: internal mutating API routes must be provably same-origin ────
  if (
    isCrossOriginBlocked({
      method: request.method,
      pathname,
      host: request.headers.get('host'),
      origin: request.headers.get('origin'),
      referer: request.headers.get('referer'),
    })
  ) {
    return NextResponse.json({ error: 'Cross-origin request blocked.' }, { status: 403 });
  }

  // ── Nonce + CSP (HTML only) ───────────────────────────────────────────
  const nonce = crypto.randomUUID().replace(/-/g, '');
  const csp = buildContentSecurityPolicy(nonce);

  // ── Request tracing: propagate a correlation id ───────────────────────
  const requestId = request.headers.get('x-request-id') ?? crypto.randomUUID();

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-request-id', requestId);
  if (!isApi) {
    requestHeaders.set('x-nonce', nonce);
    // Next reads the CSP from the request header to nonce its own scripts.
    requestHeaders.set('content-security-policy', csp);
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('x-request-id', requestId);

  // ── Security headers (all responses) ──────────────────────────────────
  for (const [name, value] of Object.entries(STATIC_SECURITY_HEADERS)) {
    response.headers.set(name, value);
  }
  if (process.env.NODE_ENV === 'production') {
    response.headers.set(
      'Strict-Transport-Security',
      'max-age=63072000; includeSubDomains; preload',
    );
  }
  if (!isApi) {
    response.headers.set('Content-Security-Policy', csp);
    // Modern reporting API endpoint group referenced by `report-to` above.
    response.headers.set('Reporting-Endpoints', `csp-endpoint="${CSP_REPORT_URI}"`);
  }

  return response;
}

export const config = {
  // Run on everything except static assets and the widget embed bundle.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|widget/).*)'],
};
