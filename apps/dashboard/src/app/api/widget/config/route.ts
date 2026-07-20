import { getWidgetByPublicKey, toPublicConfig } from '@chatbot-pro/core/widget';

import { corsJson, preflight } from '@/lib/cors';
import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(): Response {
  return preflight();
}

/** Public widget bootstrap config. `?key=cbp_pub_…`. */
export async function GET(request: Request): Promise<Response> {
  const key = new URL(request.url).searchParams.get('key');
  if (!key) return corsJson({ error: 'Missing widget key.' }, { status: 400 });

  try {
    const resolved = await getWidgetByPublicKey(key);
    if (!resolved) return corsJson({ error: 'Unknown widget key.' }, { status: 404 });
    // Public, slow-changing config — let the CDN serve it and revalidate lazily.
    return corsJson(
      { config: toPublicConfig(resolved.config) },
      {
        headers: { 'cache-control': 'public, max-age=30, s-maxage=60, stale-while-revalidate=300' },
      },
    );
  } catch (error) {
    reportRouteError('widget/config', error, request);
    return corsJson({ error: 'Failed to load widget config.' }, { status: 500 });
  }
}
