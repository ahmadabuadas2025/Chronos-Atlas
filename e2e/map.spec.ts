import { expect, test, type Page } from '@playwright/test';

/** Same rule as next.config.ts for a production build (the e2e tests run against one). */
const ALTHURAYYA = process.env.ENABLE_ALTHURAYYA === '1';

/** Phase 5: the world map. Screenshots land in docs/screenshots/map-<locale>-<moment>.png. */

const MOMENTS = [
  { t: '117', name: '117ce', expect: { en: 'ROMAN EMPIRE', ar: 'الإمبراطورية الرومانية' } },
  { t: '632', name: '632ce', expect: { en: 'SASANIAN EMPIRE', ar: 'الإمبراطورية الساسانية' } },
  { t: '-1259', name: '1259bce', expect: null },
] as const;

async function ready(page: Page) {
  await expect(page.getByTestId('world-map')).toHaveAttribute('data-status', 'ready', {
    timeout: 30_000,
  });
  // Labels are placed on the next animation frame after the data shows.
  await expect(page.locator('.map-label').first()).toBeVisible();
  await page.waitForTimeout(400);
}

/** Bytes fetched for border files (the worker's requests included). */
function trackGeoBytes(page: Page) {
  const sizes: Record<string, number> = {};
  page.on('response', async (r) => {
    if (!r.url().includes('/data/geo/')) return;
    const body = await r.body().catch(() => null);
    if (body) sizes[new URL(r.url()).pathname] = body.length;
  });
  return sizes;
}

test.use({ viewport: { width: 1440, height: 900 } });

for (const locale of ['en', 'ar'] as const) {
  for (const m of MOMENTS) {
    test(`map at ${m.name} (${locale}): borders, labels, stats; under 300 KB of borders`, async ({
      page,
    }) => {
      const sizes = trackGeoBytes(page);
      await page.goto(`/${locale}?t=${m.t}`);
      await ready(page);
      const labels = await page.locator('.map-label').allTextContents();
      if (m.expect) expect(labels).toContain(m.expect[locale]);
      // Labels never overlap.
      const boxes = await page
        .locator('.map-label')
        .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect));
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i]!;
          const b = boxes[j]!;
          const overlap =
            a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
          expect(overlap, `${labels[i]} / ${labels[j]}`).toBe(false);
        }
      await expect(page.getByTestId('map-stats')).toContainText(
        locale === 'en' ? 'World population' : 'سكان العالم',
      );
      await expect(page.getByTestId('map-credit')).toContainText('CC BY 4.0');
      const total = Object.values(sizes).reduce((a, b) => a + b, 0);
      expect(total, JSON.stringify(sizes)).toBeLessThan(300 * 1024);
      await page.screenshot({ path: `docs/screenshots/map-${locale}-${m.name}.png` });
    });
  }
}

test('hover shows name, ruler, capital and certainty; click selects and updates the sidebar and URL', async ({
  page,
}) => {
  await page.goto('/en?t=117');
  await ready(page);
  const box = (await page.locator('.maplibregl-canvas').boundingBox())!;
  // Find Roman territory by scanning (positions depend on the viewport).
  let found = false;
  for (let y = box.y + 60; y < box.y + box.height - 60 && !found; y += 20)
    for (let x = box.x + 40; x < box.x + box.width * 0.45 && !found; x += 20) {
      await page.mouse.move(x, y);
      const tip = page.getByTestId('map-tooltip');
      if ((await tip.count()) && (await tip.innerText()).startsWith('Roman Empire')) {
        await expect(tip).toContainText('Trajan');
        await expect(tip).toContainText('Rome');
        await expect(tip).toContainText('certainty');
        await page.screenshot({ path: 'docs/screenshots/map-en-117ce-tooltip.png' });
        await page.mouse.click(x, y);
        found = true;
      }
    }
  expect(found).toBe(true);
  await expect(page.getByTestId('polity-panel')).toContainText('Roman Empire');
  await expect(page).toHaveURL(/p=roman-empire/);
  await page.getByRole('button', { name: 'Clear selection' }).click();
  await expect(page.getByTestId('polity-panel')).toHaveCount(0);
});

test('keyboard: the polity list selects a polity; layers toggle; no roads at 632 say [NO DATA]', async ({
  page,
}) => {
  await page.goto('/en?t=632');
  await ready(page);
  await page.getByTestId('map-count').click();
  await page.getByRole('list', { name: 'Polities on the map' }).getByRole('button').first().click();
  await expect(page.getByTestId('polity-panel')).toBeVisible();
  await page.getByLabel('Roads and routes').check();
  await expect(page.getByTestId('routes-no-data')).toContainText('[NO DATA]');
  await expect(page.getByTestId('routes-missing')).toContainText('Silk Road');
  await page.getByLabel('Empires and states').uncheck();
  await expect(page.locator('.map-labels')).toBeHidden();
});

test('roads and places: sourced layers per moment, credited, small at world zoom', async ({
  page,
}) => {
  const sizes: Record<string, number> = {};
  page.on('response', async (r) => {
    if (!r.url().includes('/data/overlays/') || r.url().endsWith('manifest.json')) return;
    const body = await r.body().catch(() => null);
    if (body) sizes[new URL(r.url()).pathname] = body.length;
  });
  await page.goto('/en?t=117');
  await ready(page);
  await page.getByLabel('Roads and routes').check();
  const credit = page.getByTestId('map-credit-overlays');
  await expect(credit).toContainText('Itiner-e (CC BY 4.0)');
  await expect(credit).toContainText('Pleiades (CC BY 3.0)');
  await expect(credit).not.toContainText('Ṯurayyā');
  await expect(page.getByTestId('routes-no-data')).toHaveCount(0);
  await expect.poll(() => Object.keys(sizes).length).toBeGreaterThanOrEqual(2);
  for (const [path, n] of Object.entries(sizes)) expect(n, path).toBeLessThan(100 * 1024);
  await page.screenshot({ path: 'docs/screenshots/map-en-117ce-roads.png' });

  // 900 CE: Pažout's roads; al-Ṯurayyā routes and toponyms only when the build has
  // ENABLE_ALTHURAYYA=1 (off by default in production builds until reuse is confirmed).
  await page.goto('/ar?t=900');
  await ready(page);
  await page.getByLabel('الطرق والمسالك').check();
  const islamic = page.getByTestId('map-credit-overlays');
  await expect(islamic).toContainText('باجوت');
  if (ALTHURAYYA) await expect(islamic).toContainText('الثريا');
  else await expect(islamic).not.toContainText('الثريا');
  await page.screenshot({ path: 'docs/screenshots/map-ar-900ce-roads.png' });
});

test('the methodology page credits every map dataset', async ({ page }) => {
  await page.goto('/en/methodology');
  await expect(page.getByTestId('cliopatria-attribution')).toContainText('CC BY 4.0');
  await expect(page.getByTestId('source-cliopatria')).toContainText('v0.2.2');
  await expect(page.getByTestId('attribution-attrItinere')).toContainText(
    '10.5281/zenodo.17122148',
  );
  if (ALTHURAYYA)
    await expect(page.getByTestId('attribution-attrThurayya')).toContainText('CC BY 4.0');
  else await expect(page.getByTestId('attribution-attrThurayya')).toHaveCount(0);
  await expect(page.getByTestId('attribution-attrPazout')).toContainText('10.5281/zenodo.21904951');
  await expect(page.getByTestId('attribution-attrPleiades')).toContainText('CC BY 3.0');
  for (const id of ['itinere', 'pazout-levant-roads', 'pleiades'])
    await expect(page.getByTestId(`source-${id}`)).toBeVisible();
  await expect(page.getByTestId('source-althurayya')).toHaveCount(ALTHURAYYA ? 1 : 0);
});

test('/review is not served unless ATLAS_SHOW_DRAFTS=1', async ({ page }) => {
  const res = await page.goto('/en/review');
  expect(res?.status()).toBe(404);
});
