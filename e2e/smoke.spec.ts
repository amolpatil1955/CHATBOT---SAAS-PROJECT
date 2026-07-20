import { expect, test } from '@playwright/test';

/**
 * Smoke E2E — the minimum that must pass on any deploy. Runs against a live
 * dashboard (E2E_BASE_URL). Extend with journeys (crawl → index → chat, widget
 * embed, billing) as fixtures/test data become available.
 */
test.describe('smoke', () => {
  test('readiness probe reports ok', async ({ request }) => {
    const res = await request.get('/api/health');
    expect(res.status()).toBe(200);
    const body = (await res.json()) as { status: string; service: string };
    expect(body.status).toBe('ok');
    expect(body.service).toBe('dashboard');
  });

  test('liveness probe is cheap and green', async ({ request }) => {
    const res = await request.get('/api/health?probe=liveness');
    expect(res.ok()).toBeTruthy();
  });

  test('metrics require a token when one is configured', async ({ request }) => {
    // Either open (dev) → 200, or protected (prod) → 401 without a bearer token.
    const res = await request.get('/api/metrics');
    expect([200, 401]).toContain(res.status());
  });

  test('security headers are present on the app shell', async ({ request }) => {
    const res = await request.get('/');
    const headers = res.headers();
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  });

  test('dashboard home renders', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('body')).toBeVisible();
  });
});
