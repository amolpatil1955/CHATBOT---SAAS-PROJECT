/* Live check of the widget image asset pipeline: upload → list → serve → theme
 * round-trip → delete. Cleans up everything it creates.
 * Run: DATABASE_URL=... tsx scripts/verify-widget-assets.mts */
import { prisma } from '@chatbot-pro/database';

import { resolveDashboardStore } from '../src/store/index';
import {
  assetUrl,
  deleteWidgetAsset,
  listWidgetAssets,
  readWidgetAsset,
  uploadWidgetAsset,
} from '../src/widget/assets';
import { resolveDashboardWidget, updateDashboardWidget } from '../src/widget/index';

// A real 1x1 PNG.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

let pass = true;
const check = (label: string, ok: boolean): void => {
  console.warn(`  ${ok ? '✔' : '✘'} ${label}`);
  if (!ok) pass = false;
};

const storeId = await resolveDashboardStore();
const created: string[] = [];

try {
  console.warn('\nUpload:');
  const bg = await uploadWidgetAsset({
    storeId,
    kind: 'BACKGROUND',
    filename: 'verify-bg.png',
    contentType: 'image/png',
    bytes: new Uint8Array(PNG),
  });
  created.push(bg.id);
  check('background uploaded', Boolean(bg.id));
  check('url points at our own endpoint', bg.url === assetUrl(bg.id));
  check('size recorded', bg.sizeBytes === PNG.byteLength);
  check('filename recorded', bg.filename === 'verify-bg.png');

  const logo = await uploadWidgetAsset({
    storeId,
    kind: 'LOGO',
    filename: 'verify-logo.png',
    contentType: 'image/png',
    bytes: new Uint8Array(PNG),
  });
  created.push(logo.id);
  check('logo uploaded (separate kind)', logo.kind === 'LOGO');

  console.warn('\nValidation:');
  const rejected = await uploadWidgetAsset({
    storeId,
    kind: 'AVATAR',
    filename: 'x.svg',
    contentType: 'image/svg+xml',
    bytes: new Uint8Array(PNG),
  }).then(
    () => false,
    () => true,
  );
  check('SVG rejected (script vector)', rejected);

  const tooBig = await uploadWidgetAsset({
    storeId,
    kind: 'AVATAR',
    filename: 'big.png',
    contentType: 'image/png',
    bytes: new Uint8Array(5 * 1024 * 1024),
  }).then(
    () => false,
    () => true,
  );
  check('over-4MB rejected', tooBig);

  console.warn('\nList + read:');
  const all = await listWidgetAssets(undefined, storeId);
  check(
    'list includes both uploads',
    all.some((a) => a.id === bg.id) && all.some((a) => a.id === logo.id),
  );
  const backgrounds = await listWidgetAssets('BACKGROUND', storeId);
  check(
    'kind filter works',
    backgrounds.every((a) => a.kind === 'BACKGROUND'),
  );

  const raw = await readWidgetAsset(bg.id);
  check('bytes served back intact', Buffer.compare(raw!.bytes, PNG) === 0);
  check('content type served back', raw!.contentType === 'image/png');
  check('unknown id → null (404)', (await readWidgetAsset('does-not-exist')) === null);

  console.warn('\nTheme round-trip (hosted URLs accepted, others rejected):');
  const saved = await updateDashboardWidget({
    theme: { background: { type: 'image', imageUrl: bg.url }, logos: { company: logo.url } },
  });
  check('uploaded background accepted by sanitizer', saved.theme.background.imageUrl === bg.url);
  check('uploaded logo accepted by sanitizer', saved.theme.logos.company === logo.url);

  const resolved = await resolveDashboardWidget();
  check('persisted across reload', resolved.theme.logos.company === logo.url);

  console.warn('\nDelete:');
  check('delete succeeds', (await deleteWidgetAsset(bg.id, storeId)) === true);
  check('bytes gone after delete', (await readWidgetAsset(bg.id)) === null);
  check(
    'gone from list',
    !(await listWidgetAssets(undefined, storeId)).some((a) => a.id === bg.id),
  );
  check('deleting twice is a no-op', (await deleteWidgetAsset(bg.id, storeId)) === false);
  created.splice(created.indexOf(bg.id), 1);

  // Deleting an in-use image must not leave the live widget pointing at a 404.
  const afterDelete = await resolveDashboardWidget();
  check(
    'deleted background scrubbed from saved theme',
    afterDelete.theme.background.imageUrl === '',
  );
  check('background type fell back to color', afterDelete.theme.background.type === 'color');
  check('unrelated logo reference untouched', afterDelete.theme.logos.company === logo.url);

  await deleteWidgetAsset(logo.id, storeId);
  created.splice(created.indexOf(logo.id), 1);
  const afterLogoDelete = await resolveDashboardWidget();
  check('deleted logo scrubbed from saved theme', afterLogoDelete.theme.logos.company === null);

  // Store scoping: another store must not be able to delete our asset.
  const scoped = await uploadWidgetAsset({
    storeId,
    kind: 'AVATAR',
    filename: 'verify-scope.png',
    contentType: 'image/png',
    bytes: new Uint8Array(PNG),
  });
  created.push(scoped.id);
  check(
    'delete is store-scoped',
    (await deleteWidgetAsset(scoped.id, 'some-other-store')) === false,
  );
  check('still readable after foreign delete attempt', (await readWidgetAsset(scoped.id)) !== null);
} finally {
  // Clean up: remove anything still around, and clear the theme references.
  await updateDashboardWidget({
    theme: { background: { type: 'color', imageUrl: '' }, logos: { company: null } },
  }).catch(() => undefined);
  for (const id of created) await deleteWidgetAsset(id, storeId).catch(() => undefined);
  await prisma.$disconnect();
}

console.warn(`\nRESULT: ${pass ? 'PASS' : 'FAIL'}`);
process.exit(pass ? 0 : 1);
