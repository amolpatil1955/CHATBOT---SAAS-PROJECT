import { listWebsiteSources, startWebsiteIngestion } from '@chatbot-pro/core/website';

import { getClientIp, guard, handleApiError } from '@/server/api';
import { reportRouteError } from '@/server/observability';
import { enforceRateLimit } from '@/server/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** True when `raw` parses as an http(s) URL with a real host (scheme optional). */
function isValidWebsiteUrl(raw: string): boolean {
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname.includes('.');
  } catch {
    return false;
  }
}

/** List website sources for the store. */
export async function GET(): Promise<Response> {
  try {
    const sources = await listWebsiteSources();
    return Response.json({ sources });
  } catch (error) {
    return handleApiError(error, { route: 'knowledge-base/website' });
  }
}

/** Start a Firecrawl-powered website ingestion. Body: `{ url, maxPages? }`. */
export async function POST(request: Request): Promise<Response> {
  const denied = await guard('knowledge:manage', { route: 'knowledge-base/website' });
  if (denied) return denied;
  try {
    enforceRateLimit(`website:${getClientIp(request)}`, { limit: 10, windowMs: 60_000 });
  } catch (error) {
    return handleApiError(error, { route: 'knowledge-base/website' });
  }

  let body: { url?: unknown; maxPages?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: 'Expected a JSON body.' }, { status: 400 });
  }

  const url = typeof body.url === 'string' ? body.url.trim() : '';
  if (!url) {
    return Response.json({ error: 'A website URL is required.' }, { status: 400 });
  }
  // Validate the URL up front so a genuinely malformed address is the only
  // thing that reports as a caller error — everything else is a real 5xx.
  if (!isValidWebsiteUrl(url)) {
    return Response.json(
      {
        error:
          'That does not look like a valid URL. Use the full address, e.g. https://example.com',
      },
      { status: 400 },
    );
  }
  const maxPages =
    typeof body.maxPages === 'number' && Number.isFinite(body.maxPages) ? body.maxPages : undefined;

  try {
    const { sourceId } = await startWebsiteIngestion({
      url,
      ...(maxPages !== undefined ? { maxPages } : {}),
    });
    return Response.json({ sourceId }, { status: 202 });
  } catch (error) {
    // The URL already parsed, so this is a server-side failure (database,
    // Firecrawl, …). Report it as such instead of blaming the URL, and include
    // the cause outside production so it is debuggable.
    reportRouteError('knowledge-base/website', error, request);
    const detail = error instanceof Error ? error.message : String(error);
    return Response.json(
      {
        error:
          process.env.NODE_ENV === 'production'
            ? 'Could not start the fetch. Please try again or check the server logs.'
            : `Could not start the fetch: ${detail}`,
      },
      { status: 500 },
    );
  }
}
