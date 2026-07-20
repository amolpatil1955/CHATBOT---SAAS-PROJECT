import { describe, expect, it } from 'vitest';

import { buildContentSecurityPolicy, hostOf, isCrossOriginBlocked, isPublicApi } from './security';

describe('isPublicApi', () => {
  it('matches self-authenticating prefixes and their subpaths', () => {
    expect(isPublicApi('/api/widget/chat')).toBe(true);
    expect(isPublicApi('/api/mcp')).toBe(true);
    expect(isPublicApi('/api/shopify/webhooks')).toBe(true);
    expect(isPublicApi('/api/gdpr')).toBe(true);
    expect(isPublicApi('/api/csp-report')).toBe(true);
  });

  it('does not match internal routes', () => {
    expect(isPublicApi('/api/billing/subscribe')).toBe(false);
    expect(isPublicApi('/api/mcp-internal')).toBe(false); // prefix boundary
  });
});

describe('hostOf', () => {
  it('extracts the host from a URL', () => {
    expect(hostOf('https://app.example.com/x')).toBe('app.example.com');
  });
  it('returns null for unparseable / empty values', () => {
    expect(hostOf(null)).toBeNull();
    expect(hostOf('not a url')).toBeNull();
  });
});

describe('isCrossOriginBlocked (CSRF)', () => {
  const base = { method: 'POST', pathname: '/api/billing/subscribe', host: 'app.example.com' };

  it('allows a same-origin request (Origin matches Host)', () => {
    expect(
      isCrossOriginBlocked({ ...base, origin: 'https://app.example.com', referer: null }),
    ).toBe(false);
  });

  it('blocks a cross-origin request (Origin mismatch)', () => {
    expect(isCrossOriginBlocked({ ...base, origin: 'https://evil.com', referer: null })).toBe(true);
  });

  it('falls back to Referer when Origin is absent', () => {
    expect(
      isCrossOriginBlocked({ ...base, origin: null, referer: 'https://app.example.com/page' }),
    ).toBe(false);
    expect(isCrossOriginBlocked({ ...base, origin: null, referer: 'https://evil.com/page' })).toBe(
      true,
    );
  });

  it('blocks when neither Origin nor Referer is present (closes the bypass)', () => {
    expect(isCrossOriginBlocked({ ...base, origin: null, referer: null })).toBe(true);
  });

  it('never blocks safe methods', () => {
    expect(isCrossOriginBlocked({ ...base, method: 'GET', origin: null, referer: null })).toBe(
      false,
    );
  });

  it('never blocks self-authenticating public routes (webhooks have no Origin)', () => {
    expect(
      isCrossOriginBlocked({
        method: 'POST',
        pathname: '/api/shopify/webhooks',
        host: 'app.example.com',
        origin: null,
        referer: null,
      }),
    ).toBe(false);
  });

  it('ignores non-API paths', () => {
    expect(
      isCrossOriginBlocked({ ...base, pathname: '/dashboard', origin: null, referer: null }),
    ).toBe(false);
  });
});

describe('buildContentSecurityPolicy', () => {
  it('embeds the nonce and hardening directives', () => {
    const csp = buildContentSecurityPolicy('abc123');
    expect(csp).toContain("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain('report-uri /api/csp-report');
    expect(csp).toContain('report-to csp-endpoint');
  });
});
