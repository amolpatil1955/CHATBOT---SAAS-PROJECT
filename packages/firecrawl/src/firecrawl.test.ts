import { describe, expect, it, vi } from 'vitest';

import { FirecrawlHttpClient } from './client';
import { FirecrawlFixtureClient } from './fixture';
import { FirecrawlError } from './types';

import { buildCrawlRequest, createFirecrawlClient, isFirecrawlConfigured } from './index';

describe('FirecrawlFixtureClient', () => {
  it('reveals pages incrementally and completes', async () => {
    const client = new FirecrawlFixtureClient();
    const { id } = await client.startCrawl({ url: 'https://shop.example', limit: 5 });
    expect(id).toContain('shopexample');

    const first = await client.getCrawlStatus(id);
    expect(first.total).toBe(5);
    expect(first.status).toBe('scraping');
    expect(first.completed).toBeLessThan(5);

    let status = first;
    for (let i = 0; i < 5 && status.status !== 'completed'; i += 1) {
      status = await client.getCrawlStatus(id);
    }
    expect(status.status).toBe('completed');
    expect(status.completed).toBe(5);
    expect(status.data).toHaveLength(5);

    const home = status.data[0]!;
    expect(home.markdown).toContain('# Home');
    expect(home.metadata.favicon).toBe('https://shop.example/favicon.ico');
    expect(home.metadata.ogImage).toBe('https://shop.example/og-image.png');
    expect(home.metadata.sourceURL).toBe('https://shop.example/');
  });

  it('rejects unknown jobs', async () => {
    const client = new FirecrawlFixtureClient();
    await expect(client.getCrawlStatus('nope')).rejects.toBeInstanceOf(FirecrawlError);
  });
});

describe('createFirecrawlClient', () => {
  it('falls back to the fixture when no key is set', () => {
    const client = createFirecrawlClient({ apiKey: '' });
    expect(client.mode).toBe('fixture');
    expect(isFirecrawlConfigured({ apiKey: 'changeme' })).toBe(false);
  });

  it('uses the live client when a real key is present', () => {
    const client = createFirecrawlClient({ apiKey: 'fc-live-123' });
    expect(client.mode).toBe('live');
    expect(isFirecrawlConfigured({ apiKey: 'fc-live-123' })).toBe(true);
  });
});

describe('buildCrawlRequest', () => {
  it('applies markdown defaults and clamps the limit', () => {
    const req = buildCrawlRequest({ url: 'https://x.example', limit: 9999 });
    expect(req.scrapeOptions?.formats).toContain('markdown');
    expect(req.scrapeOptions?.onlyMainContent).toBe(true);
    expect(req.limit).toBe(200);
    expect(req.sitemap).toBe('include');
  });

  it('adds the screenshot format when requested', () => {
    const req = buildCrawlRequest({ url: 'https://x.example', includeScreenshot: true });
    expect(req.scrapeOptions?.formats).toContain('screenshot');
  });
});

describe('FirecrawlHttpClient', () => {
  it('parses a successful start response', async () => {
    const fetchImpl = vi.fn(
      async () => new Response(JSON.stringify({ success: true, id: 'job-1' }), { status: 200 }),
    ) as unknown as typeof fetch;
    const client = new FirecrawlHttpClient({ apiKey: 'k', fetchImpl });
    const result = await client.startCrawl({ url: 'https://x.example' });
    expect(result.id).toBe('job-1');
  });

  it('fails fast on a 401 without retrying', async () => {
    const fetchImpl = vi.fn(
      async () => new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 }),
    ) as unknown as typeof fetch;
    const client = new FirecrawlHttpClient({ apiKey: 'bad', fetchImpl, maxRetries: 3 });
    await expect(client.getCrawlStatus('job-1')).rejects.toMatchObject({ status: 401 });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});
