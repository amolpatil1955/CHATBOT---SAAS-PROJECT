import { randomBytes } from 'node:crypto';

import { type Prisma, WidgetAssetKind, prisma } from '@chatbot-pro/database';

import { resolveDashboardStore } from '../store';
import { getFileStorage } from '../uploads/storage';

/**
 * Widget image assets: backgrounds, company logos, bot avatars, and launcher
 * icons uploaded from the Widget Builder. Bytes go to the file-storage backend;
 * the row is the catalogue entry the gallery renders.
 */

export { WidgetAssetKind };

export interface WidgetAssetView {
  id: string;
  kind: WidgetAssetKind;
  filename: string;
  contentType: string;
  sizeBytes: number;
  /** Public path the widget/preview loads the image from. */
  url: string;
  createdAt: string;
}

export interface UploadWidgetAssetInput {
  storeId?: string;
  kind: WidgetAssetKind;
  filename: string;
  contentType: string;
  bytes: Uint8Array;
}

/** Image types we accept for widget assets. SVG is excluded (script vector). */
export const ALLOWED_ASSET_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

export const MAX_ASSET_BYTES = 4 * 1024 * 1024;

/** The public URL for an asset. Relative so it works on any host/origin. */
export function assetUrl(id: string): string {
  return `/api/widget/assets/${id}/raw`;
}

function toView(row: {
  id: string;
  kind: WidgetAssetKind;
  filename: string;
  contentType: string;
  sizeBytes: number;
  createdAt: Date;
}): WidgetAssetView {
  return {
    id: row.id,
    kind: row.kind,
    filename: row.filename,
    contentType: row.contentType,
    sizeBytes: row.sizeBytes,
    url: assetUrl(row.id),
    createdAt: row.createdAt.toISOString(),
  };
}

/** Store an uploaded image and return its catalogue entry. */
export async function uploadWidgetAsset(input: UploadWidgetAssetInput): Promise<WidgetAssetView> {
  if (!ALLOWED_ASSET_TYPES.has(input.contentType)) {
    throw new Error('Unsupported image type. Use PNG, JPEG, WEBP, or GIF.');
  }
  if (input.bytes.byteLength === 0) throw new Error('The image is empty.');
  if (input.bytes.byteLength > MAX_ASSET_BYTES)
    throw new Error('The image exceeds the 4 MB limit.');

  const storeId = input.storeId ?? (await resolveDashboardStore());
  const ext = input.contentType.split('/')[1] ?? 'png';
  const storageKey = `widget/${storeId}/${randomBytes(12).toString('hex')}.${ext}`;
  await getFileStorage().save(storageKey, input.bytes);

  const row = await prisma.widgetAsset.create({
    data: {
      storeId,
      kind: input.kind,
      filename: input.filename.slice(0, 120),
      contentType: input.contentType,
      sizeBytes: input.bytes.byteLength,
      storageKey,
    },
  });
  return toView(row);
}

/** Every uploaded asset for the store, newest first (optionally by kind). */
export async function listWidgetAssets(
  kind?: WidgetAssetKind,
  storeId?: string,
): Promise<WidgetAssetView[]> {
  const sid = storeId ?? (await resolveDashboardStore());
  const rows = await prisma.widgetAsset.findMany({
    where: { storeId: sid, ...(kind ? { kind } : {}) },
    orderBy: { createdAt: 'desc' },
  });
  return rows.map(toView);
}

/** Raw bytes + content type for serving. Public — no store scoping by design. */
export async function readWidgetAsset(
  id: string,
): Promise<{ bytes: Buffer; contentType: string } | null> {
  const row = await prisma.widgetAsset.findUnique({
    where: { id },
    select: { storageKey: true, contentType: true },
  });
  if (!row) return null;
  try {
    const bytes = await getFileStorage().read(row.storageKey);
    return { bytes, contentType: row.contentType };
  } catch {
    return null;
  }
}

/**
 * Delete an asset (row + bytes) and drop any reference to it from the store's
 * saved theme. Scoped to the store.
 *
 * Scrubbing the theme is the point: without it, deleting an image that the saved
 * theme still points at would leave the *live* widget rendering a 404 until the
 * merchant happened to re-save the builder.
 */
export async function deleteWidgetAsset(id: string, storeId?: string): Promise<boolean> {
  const sid = storeId ?? (await resolveDashboardStore());
  const row = await prisma.widgetAsset.findFirst({
    where: { id, storeId: sid },
    select: { id: true, storageKey: true },
  });
  if (!row) return false;
  await getFileStorage()
    .remove(row.storageKey)
    .catch(() => {});
  await prisma.widgetAsset.delete({ where: { id: row.id } });
  await clearAssetFromTheme(sid, assetUrl(id));
  return true;
}

/** Remove every reference to `url` from the store's stored widget theme. */
async function clearAssetFromTheme(storeId: string, url: string): Promise<void> {
  const config = await prisma.widgetConfig.findUnique({
    where: { storeId },
    select: { id: true, theme: true },
  });
  if (!config?.theme) return;

  const theme = config.theme as Record<string, unknown>;
  const logos = (theme.logos ?? {}) as Record<string, unknown>;
  const background = (theme.background ?? {}) as Record<string, unknown>;

  const nextLogos = {
    ...logos,
    ...(logos.company === url ? { company: null } : {}),
    ...(logos.avatar === url ? { avatar: null } : {}),
    ...(logos.launcher === url ? { launcher: null } : {}),
  };
  const usedAsBackground = background.imageUrl === url;
  const nextBackground = usedAsBackground
    ? // Fall back to a solid color; an image background with no image is blank.
      { ...background, imageUrl: '', type: 'color' }
    : background;

  const changed = JSON.stringify(nextLogos) !== JSON.stringify(logos) || usedAsBackground;
  if (!changed) return;

  await prisma.widgetConfig.update({
    where: { id: config.id },
    data: {
      theme: { ...theme, logos: nextLogos, background: nextBackground } as Prisma.InputJsonValue,
    },
  });
}
