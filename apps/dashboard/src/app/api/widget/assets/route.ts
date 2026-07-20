import {
  ALLOWED_ASSET_TYPES,
  MAX_ASSET_BYTES,
  WidgetAssetKind,
  listWidgetAssets,
  uploadWidgetAsset,
} from '@chatbot-pro/core/widget';

import { getClientIp, guard, handleApiError } from '@/server/api';
import { reportRouteError } from '@/server/observability';
import { enforceRateLimit } from '@/server/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const KINDS = new Set<string>(Object.values(WidgetAssetKind));

function toKind(raw: unknown): WidgetAssetKind | null {
  return typeof raw === 'string' && KINDS.has(raw) ? (raw as WidgetAssetKind) : null;
}

/** List the store's uploaded widget images. Optional `?kind=BACKGROUND`. */
export async function GET(request: Request): Promise<Response> {
  const denied = await guard('widget:manage', { route: 'widget/assets', op: 'list' });
  if (denied) return denied;

  const raw = new URL(request.url).searchParams.get('kind');
  if (raw !== null && toKind(raw) === null) {
    return Response.json({ error: 'Unknown asset kind.' }, { status: 400 });
  }

  try {
    const assets = await listWidgetAssets(toKind(raw) ?? undefined);
    return Response.json({ assets });
  } catch (error) {
    reportRouteError('widget/assets', error, request);
    return Response.json({ error: 'Failed to load uploaded images.' }, { status: 500 });
  }
}

/** Upload a widget image. Multipart fields: `file`, `kind`. Requires `widget:manage`. */
export async function POST(request: Request): Promise<Response> {
  const denied = await guard('widget:manage', { route: 'widget/assets', op: 'upload' });
  if (denied) return denied;
  try {
    enforceRateLimit(`widget-asset:${getClientIp(request)}`, { limit: 30, windowMs: 60_000 });
  } catch (error) {
    return handleApiError(error, { route: 'widget/assets' });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: 'Expected multipart form data.' }, { status: 400 });
  }

  const kind = toKind(form.get('kind'));
  if (!kind) {
    return Response.json(
      { error: 'A valid `kind` is required (BACKGROUND, LOGO, AVATAR, or LAUNCHER).' },
      { status: 400 },
    );
  }

  const file = form.get('file');
  if (!(file instanceof File)) {
    return Response.json({ error: 'No image provided.' }, { status: 400 });
  }
  if (!ALLOWED_ASSET_TYPES.has(file.type)) {
    return Response.json(
      { error: 'Unsupported image type. Use PNG, JPEG, WEBP, or GIF.' },
      { status: 415 },
    );
  }
  if (file.size === 0) return Response.json({ error: 'The image is empty.' }, { status: 400 });
  if (file.size > MAX_ASSET_BYTES) {
    return Response.json({ error: 'The image exceeds the 4 MB limit.' }, { status: 413 });
  }

  try {
    const asset = await uploadWidgetAsset({
      kind,
      filename: file.name || 'image',
      contentType: file.type,
      bytes: new Uint8Array(await file.arrayBuffer()),
    });
    return Response.json({ asset }, { status: 201 });
  } catch (error) {
    reportRouteError('widget/assets', error, request);
    return Response.json({ error: 'Failed to save the image.' }, { status: 500 });
  }
}
