import { readWidgetAsset } from '@chatbot-pro/core/widget';

import { preflight, withCors } from '@/lib/cors';
import { reportRouteError } from '@/server/observability';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function OPTIONS(): Response {
  return preflight();
}

/**
 * Serve an uploaded widget image.
 *
 * Public by design and unauthenticated: the widget renders on arbitrary merchant
 * origins, so its background/logo/avatar/launcher images must load there. IDs are
 * unguessable cuids and the content is merchant branding meant to be seen by
 * their visitors, so there is nothing to gate. Content types are whitelisted at
 * upload (never SVG), and the bytes are served with a nosniff header.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  try {
    const asset = await readWidgetAsset(id);
    if (!asset) {
      return new Response('Not found', { status: 404, headers: withCors() });
    }
    return new Response(new Uint8Array(asset.bytes), {
      headers: withCors({
        'content-type': asset.contentType,
        'content-length': String(asset.bytes.byteLength),
        'x-content-type-options': 'nosniff',
        // Bytes are immutable — a replacement gets a new id, so cache hard.
        'cache-control': 'public, max-age=31536000, immutable',
      }),
    });
  } catch (error) {
    reportRouteError('widget/assets/[id]/raw', error, request);
    return new Response('Failed to load image', { status: 500, headers: withCors() });
  }
}
