import { expect, test, type Page } from '@playwright/test';

/**
 * Widget Builder E2E — the acceptance criteria for the builder UX, checked in a
 * real browser because they are all layout/interaction properties that no unit
 * test can observe: independent scrolling, a sticky preview, uploads rendering
 * previews, and the preview reacting without a save or refresh.
 *
 * Requires a seeded dashboard and a session (logs in with the demo user).
 */

const EMAIL = process.env.E2E_EMAIL ?? 'frank@harrisluxuryrealty.com';
const PASSWORD = process.env.E2E_PASSWORD ?? 'ChatBotPro!2026';
/** Must match playwright.config.ts's baseURL. */
const ORIGIN = new URL(process.env.E2E_BASE_URL ?? 'http://localhost:3000').origin;

// A real 1x1 PNG, uploaded through the actual file input.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

async function login(page: Page): Promise<void> {
  // The CSRF guard requires a same-origin Origin header on mutating routes;
  // Playwright's request API sends none, so set it explicitly.
  const res = await page.request.post('/api/auth/login', {
    data: { email: EMAIL, password: PASSWORD },
    headers: { origin: ORIGIN },
  });
  expect(res.ok(), 'demo login should succeed — is the DB seeded?').toBeTruthy();
}

/** Open a collapsed settings section by its heading. */
async function openSection(page: Page, title: string): Promise<void> {
  const header = page.getByRole('button', { name: new RegExp(`^${title}`, 'i') }).first();
  if ((await header.getAttribute('aria-expanded')) === 'false') await header.click();
}

test.describe('widget builder', () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
    await page.goto('/widget');
    await expect(page.getByText('Live preview')).toBeVisible({ timeout: 20_000 });
  });

  test('left settings panel scrolls independently of the page', async ({ page }) => {
    const panel = page.locator('div.xl\\:overflow-y-auto').first();
    await expect(panel).toBeVisible();

    // Expand a few sections so the content genuinely overflows — collapsed, it
    // may legitimately fit, and then there would be nothing to scroll.
    for (const section of ['General', 'Branding', 'Chat area']) await openSection(page, section);

    // The panel must be its own scroll container: taller content than box.
    const { scrollHeight, clientHeight, overflowY } = await panel.evaluate((el) => ({
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      overflowY: getComputedStyle(el).overflowY,
    }));
    expect(overflowY).toBe('auto');
    expect(scrollHeight).toBeGreaterThan(clientHeight);

    // Scrolling it must not scroll the document.
    const pageYBefore = await page.evaluate(() => window.scrollY);
    await panel.evaluate((el) => el.scrollTo(0, 400));
    expect(await panel.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    expect(await page.evaluate(() => window.scrollY)).toBe(pageYBefore);
  });

  test('preview stays visible while the settings panel scrolls', async ({ page }) => {
    const preview = page.getByText('Live preview');
    const panel = page.locator('div.xl\\:overflow-y-auto').first();

    const before = await preview.boundingBox();
    await panel.evaluate((el) => el.scrollTo(0, el.scrollHeight));
    await page.waitForTimeout(300);
    const after = await preview.boundingBox();

    await expect(preview).toBeInViewport();
    expect(after?.y).toBeCloseTo(before?.y ?? 0, 0);
  });

  test('live preview updates instantly — no save, no refresh', async ({ page }) => {
    await openSection(page, 'General');
    const title = page.getByLabel('Widget name');
    const unique = `Instant ${Date.now()}`;
    await title.fill(unique);

    // Appears in the preview with no Save click and no reload.
    await expect(page.locator('.shadow-2xl').getByText(unique)).toBeVisible({ timeout: 3_000 });
  });

  test('animation choices apply to the preview immediately', async ({ page }) => {
    await openSection(page, 'Animations');

    const bounce = page.getByRole('radio', { name: 'Bounce In', exact: true });
    await bounce.click();
    await expect(bounce).toHaveClass(/border-primary/);

    // The panel re-keys on the entrance animation, replaying it.
    await expect(page.locator('.shadow-2xl').first()).toHaveClass(/zoom-in-50/);

    const wave = page.getByRole('radio', { name: 'Wave', exact: true });
    await wave.click();
    await expect(wave).toHaveClass(/border-primary/);
  });

  test('uploaded images show a preview, filename, and delete/replace', async ({ page }) => {
    await openSection(page, 'General');

    await page
      .getByLabel('Upload Company logo')
      .setInputFiles({ name: 'e2e-logo.png', mimeType: 'image/png', buffer: PNG });

    // Preview + metadata + controls, per the acceptance criteria.
    await expect(page.getByText('e2e-logo.png').first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: /Replace/i }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Clear Company logo' })).toBeVisible();

    // The image is served by our own endpoint and actually decodes — visible
    // alone would pass on a broken src, so poll until the bytes have loaded.
    const img = page.locator('img[src^="/api/widget/assets/"]').first();
    await expect(img).toBeVisible();
    await expect
      .poll(async () => img.evaluate((el: HTMLImageElement) => el.naturalWidth), {
        timeout: 10_000,
      })
      .toBeGreaterThan(0);

    // Gallery: thumbnail present, one click to select.
    await expect(page.getByText(/Your uploads \(\d+\)/).first()).toBeVisible();

    // Clean up through the UI — this is also the delete affordance under test.
    // `.first()`: uploading the same filename twice is legal, so the label alone
    // isn't unique.
    await page
      .getByRole('button', { name: /^Delete e2e-logo\.png$/ })
      .first()
      .click();
    await expect(page.getByText('e2e-logo.png')).toHaveCount(0, { timeout: 10_000 });
  });

  test('background accepts an upload and offers no URL input', async ({ page }) => {
    await openSection(page, 'Background');

    await page
      .getByLabel('Upload Background image')
      .setInputFiles({ name: 'e2e-bg.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.getByText('e2e-bg.png').first()).toBeVisible({ timeout: 15_000 });

    // Selecting an upload switches the background type to Image.
    await expect(page.getByRole('radio', { name: 'Image', exact: true })).toHaveClass(
      /border-primary/,
    );

    // "No URL input. Only image upload." — there must be no URL field here.
    const section = page.locator('div', { has: page.getByText('e2e-bg.png') }).last();
    await expect(section.locator('input[type="url"]')).toHaveCount(0);

    await page
      .getByRole('button', { name: /^Delete e2e-bg\.png$/ })
      .first()
      .click();
    await expect(page.getByText('e2e-bg.png')).toHaveCount(0, { timeout: 10_000 });
  });

  test('launcher accepts a custom icon upload', async ({ page }) => {
    await openSection(page, 'Launcher');

    await page
      .getByLabel('Upload Custom launcher icon')
      .setInputFiles({ name: 'e2e-launcher.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.getByText('e2e-launcher.png').first()).toBeVisible({ timeout: 15_000 });

    await page
      .getByRole('button', { name: /^Delete e2e-launcher\.png$/ })
      .first()
      .click();
    await expect(page.getByText('e2e-launcher.png')).toHaveCount(0, { timeout: 10_000 });
  });

  test('save persists settings and Show Preview renders the real widget', async ({ page }) => {
    await openSection(page, 'General');
    const unique = `Saved ${Date.now()}`;
    await page.getByLabel('Widget name').fill(unique);

    await page.getByRole('button', { name: /Save settings/i }).click();
    await expect(page.getByRole('button', { name: /Saved/i })).toBeVisible({ timeout: 15_000 });

    // Show Preview opens a dedicated page — the real embed, saved settings only.
    await page.goto('/widget-preview');
    await expect(page.getByText('This is your live widget.')).toBeVisible({ timeout: 25_000 });

    // No builder chrome here.
    await expect(page.getByText('Live preview')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Save settings/i })).toHaveCount(0);

    // The real widget bundle mounted a shadow-root host and applied saved
    // config. `init()` fire-and-forgets `mount()`, whose config fetch and DOM
    // build land a tick later — so poll rather than read once.
    const host = page.locator('[data-chatbot-pro]');
    await expect(host).toBeAttached({ timeout: 20_000 });
    await expect
      .poll(
        async () =>
          host.evaluate((el) => el.shadowRoot?.querySelector('.cbp-title')?.textContent ?? ''),
        { timeout: 20_000 },
      )
      .toBe(unique);
  });

  test('preview page is gated behind a session', async ({ browser }) => {
    // A fresh context has no session cookie.
    const context = await browser.newContext();
    const res = await context.request.get('/widget-preview', { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    expect(res.headers()['location']).toContain('/login');
    await context.close();
  });
});
