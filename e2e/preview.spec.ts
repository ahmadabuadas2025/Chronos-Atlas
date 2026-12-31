import { expect, test, type Page } from '@playwright/test';
import { approved, approvedCount } from './religious';

/**
 * Release checks for a deployment: run against a Netlify Deploy Preview with
 *   PREVIEW_URL=https://deploy-preview-N--<site>.netlify.app npx playwright test --project=preview
 * (.github/workflows/preview-checks.yml does this when Netlify reports a finished preview), and
 * against the local production build in the normal suite. What a deployment must never get
 * wrong: religious drafts hidden, al-Ṯurayyā off until its reuse is confirmed, every dataset
 * credited, Arabic right on the first paint, and (deployments only) border files that load.
 */
test.use({ viewport: { width: 1440, height: 900 } });

const PREVIEW = process.env.PREVIEW_URL ?? '';
// The flag the build was made with (the preview workflow passes the value it expects: off).
const ALTHURAYYA = process.env.ENABLE_ALTHURAYYA === '1';

async function mapReady(page: Page) {
  await expect(page.getByTestId('world-map')).toHaveAttribute('data-status', 'ready', {
    timeout: 60_000,
  });
  await expect(page.locator('.map-label').first()).toBeVisible();
}

test.describe('religious drafts are hidden, approved records shown', () => {
  test('the published data holds no unapproved religious record', async ({ request }) => {
    const res = await request.get('/api/chronicle');
    expect(res.ok()).toBe(true);
    const bundle = (await res.json()) as Record<
      string,
      { id: string; religious?: boolean; review_status: string }[]
    >;
    for (const table of ['events', 'figures', 'documents', 'images'] as const) {
      const leaked = (bundle[table] ?? []).filter(
        (r) => r.religious && r.review_status !== 'approved',
      );
      expect(leaked.map((r) => `${table}/${r.id}`)).toEqual([]);
    }
    // Known religious records (prophets, the Hijra): served exactly when the owner approved
    // them, whatever the bundle's own flags say (checked against data/).
    const ids = new Set([...(bundle.events ?? []), ...(bundle.figures ?? [])].map((r) => r.id));
    for (const [table, id] of [
      ['figures', 'muhammad'],
      ['figures', 'adam'],
      ['events', 'hijra'],
      ['events', 'first-revelation'],
    ] as const)
      expect(ids.has(id), `${table}/${id}`).toBe(approved(table, id));
  });

  test('the sacred lane shows no unapproved step, and /review is not public', async ({
    page,
    request,
  }) => {
    await page.goto('/en/deep-time');
    const lane = page.getByTestId('sacred-lane');
    await expect(lane.getByTestId('sacred-note')).toBeVisible({ timeout: 30_000 });
    // Approved steps only (all 27 since the owner's approval on 2026-12-31).
    await expect(lane.locator('[data-step]')).toHaveCount(approvedCount('sacred_sequence'));
    expect((await request.get('/en/review')).status()).toBe(404);
  });
});

test.describe('al-Ṯurayyā follows ENABLE_ALTHURAYYA (off until its reuse is confirmed)', () => {
  test('methodology, map credit and network', async ({ page }) => {
    const thurayya: string[] = [];
    page.on('request', (r) => {
      if (/\/(routes|cities)(-major)?-th/.test(r.url())) thurayya.push(r.url());
    });
    await page.goto('/en/methodology');
    await expect(page.getByTestId('attribution-attrThurayya')).toHaveCount(ALTHURAYYA ? 1 : 0);
    await expect(page.getByTestId('source-althurayya')).toHaveCount(ALTHURAYYA ? 1 : 0);

    // 900 CE with roads on: al-Ṯurayyā's years, so its packs would load here if enabled.
    await page.goto('/ar?t=900');
    await mapReady(page);
    await page.getByLabel('الطرق والمسالك').check();
    const credit = page.getByTestId('map-credit-overlays');
    await expect(credit).toContainText('باجوت');
    if (ALTHURAYYA) await expect(credit).toContainText('الثريا');
    else {
      await expect(credit).not.toContainText('الثريا');
      await page.waitForTimeout(1500);
      expect(thurayya).toEqual([]);
    }
  });
});

test('attribution: the map credits its data and links to the methodology, which credits every dataset', async ({
  page,
}) => {
  await page.goto('/en?t=117');
  const credit = page.getByTestId('map-credit');
  await expect(credit).toContainText('Cliopatria');
  await expect(credit).toContainText('CC BY 4.0');
  await credit.getByRole('link', { name: 'Methodology' }).click();
  await expect(page).toHaveURL(/\/en\/methodology/);
  await expect(page.getByTestId('cliopatria-attribution')).toContainText('CC BY 4.0');
  await expect(page.getByTestId('source-cliopatria')).toContainText('v0.2.2');
  await expect(page.getByTestId('attribution-attrItinere')).toContainText(
    '10.5281/zenodo.17122148',
  );
  await expect(page.getByTestId('attribution-attrPazout')).toContainText('10.5281/zenodo.21904951');
  await expect(page.getByTestId('attribution-attrPleiades')).toContainText('CC BY 3.0');
});

test('Arabic first paint (no JavaScript): URL state, RTL, Arabic digits and the Arabic fonts', async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto('/ar/country/egy?t=632&focus=islam');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByTestId('chronicle-time')).toHaveText('٦٣٢ م / ١٠–١١ هـ');
    // The two Arabic faces are preloaded and their critical CSS is inline in <head>.
    const preloads = await page
      .locator('link[rel="preload"][as="font"]')
      .evaluateAll((els) => els.map((e) => e.getAttribute('href') ?? ''));
    expect(preloads.some((h) => h.includes('reemkufi'))).toBe(true);
    expect(preloads.some((h) => h.includes('amiri'))).toBe(true);
    for (const href of preloads) {
      const res = await page.request.get(href);
      expect(res.status(), href).toBe(200);
    }
    // Chromium drew the label with the Arabic display face (not a fallback).
    await page.evaluate(() => document.fonts.ready);
    const cdp = await context.newCDPSession(page);
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
    const { nodeIds } = await cdp.send('DOM.querySelectorAll', {
      nodeId: root.nodeId,
      selector: '[data-testid="chronicle-time"], [data-testid="chronicle-time"] *',
    });
    const families = new Set<string>();
    for (const id of nodeIds) {
      const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId: id });
      for (const f of fonts) families.add(f.familyName);
    }
    expect([...families]).toContain('Reem Kufi');
  } finally {
    await context.close();
  }
});

test.describe('deployment only', () => {
  test.skip(!PREVIEW, 'set PREVIEW_URL to check a deployment');

  test('border files load (from R2 when DATA_CDN_HOST is given), the map picture from the site', async ({
    page,
  }) => {
    const geo: { url: string; status: number }[] = [];
    page.on('response', (r) => {
      if (/\/geo\/[^/]+\/(lod\d|manifest)/.test(r.url()) || r.url().includes('/data/geo/'))
        geo.push({ url: r.url(), status: r.status() });
    });
    await page.goto('/en?t=632');
    // It fades out once the live map has drawn, so wait for it to load, not to be visible.
    const poster = page.getByTestId('map-poster');
    await expect
      .poll(() => poster.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth), {
        timeout: 30_000,
      })
      .toBeGreaterThan(0);
    const src = await poster.evaluate((img: HTMLImageElement) => img.currentSrc);
    expect(src).toContain('/api/poster/');
    const res = await page.request.get(src);
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toBe('image/webp');
    await mapReady(page);
    expect(geo.length).toBeGreaterThan(0);
    for (const g of geo) expect(g.status, g.url).toBeLessThan(400);
    // Default: published with the site (GitHub Release archive); with R2: from its host.
    const host = process.env.DATA_CDN_HOST || new URL(PREVIEW).host;
    for (const g of geo) expect(new URL(g.url).host, g.url).toBe(host);
  });

  test('canonical links and the sitemap use an https origin, never localhost', async ({
    page,
    request,
  }) => {
    await page.goto('/en');
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).toMatch(/^https:\/\//);
    expect(canonical).not.toContain('localhost');
    const sitemap = await (await request.get('/sitemap.xml')).text();
    expect(sitemap).not.toContain('localhost');
  });
});
