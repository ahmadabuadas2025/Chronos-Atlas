import { devices, expect, test, type Page } from '@playwright/test';

/**
 * The map picture (phase 14): in the server HTML, kept on touch devices until the first
 * touch, the screen-reader summary works before MapLibre loads, and the live map opens on
 * the picture's exact camera (no jump at the swap).
 */
const WORLD = 512;
const mercX = (lon: number) => ((lon + 180) / 360) * WORLD;
const mercY = (lat: number) =>
  ((180 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))) / 360) * WORLD;

/**
 * The camera the picture shows, from where it sits in the map box: the size of the whole
 * world square on screen and the world point (in world units) under the box's centre.
 */
async function posterCamera(page: Page) {
  return page.evaluate(() => {
    const el = document.querySelector<HTMLElement>('[data-testid="map-poster"]')!;
    // Phones (viewport up to 600 px) show the phone crop.
    const which = innerWidth <= 600 ? el.dataset.cropPhone! : el.dataset.crop!;
    const [cx, cy, cw] = which.split(',').map(Number) as [number, number, number];
    const img = el.getBoundingClientRect();
    const box = document.querySelector('[data-testid="world-map"]')!.getBoundingClientRect();
    const scale = img.width / cw; // screen px per world unit
    return {
      size: 512 * scale,
      x: cx + (box.left + box.width / 2 - img.left) / scale,
      y: cy + (box.top + box.height / 2 - img.top) / scale,
      scale,
    };
  });
}

test('the server HTML already has the picture (no JS)', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await ctx.newPage();
    await page.goto('/ar/country/egy?t=632&focus=islam');
    const img = page.getByTestId('map-poster');
    await expect(img).toHaveAttribute(
      'src',
      /\/api\/poster\/[0-9a-f]+\/632\/all\/egy\/.+\/1x\.webp$/,
    );
    await expect(img).toHaveAttribute('srcset', /1x\.webp 1x, .+2x\.webp 2x$/);
    expect(await img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(
      true,
    );
    await expect(page.locator('picture source')).toHaveAttribute('srcset', /phone\.webp$/);
  } finally {
    await ctx.close();
  }
});

for (const [name, url] of [
  ['world', '/en?t=632'],
  ['country', '/en/country/egy?t=632'],
] as const) {
  test(`touch device (${name}): picture until the first touch, summary before, no jump after`, async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ ...devices['Pixel 7'] });
    try {
      const page = await ctx.newPage();
      await page.goto(url);
      const map = page.getByTestId('world-map');
      await expect(page.getByTestId('map-poster')).toBeVisible();
      await expect(page.getByTestId('map-summary')).toContainText('Map at 632 CE');
      await expect(page.getByTestId('map-summary')).toContainText('Largest by area');
      await page.waitForTimeout(3000);
      await expect(map).toHaveAttribute('data-live', 'false'); // no MapLibre without a touch
      const before = await posterCamera(page);

      const bb = (await map.boundingBox())!;
      await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height * 0.6);
      await expect(map).toHaveAttribute('data-status', 'ready', { timeout: 60_000 });
      await expect(page.getByTestId('map-poster')).toHaveAttribute('data-hidden', 'true');
      const [lon, lat, zoom] = (await map.locator('[data-camera]').getAttribute('data-camera'))!
        .split(',')
        .map(Number) as [number, number, number];
      // Same zoom (world square size) and the same point at the centre, within a pixel.
      expect(Math.abs(WORLD * 2 ** zoom - before.size)).toBeLessThan(1);
      // Within a screen pixel.
      expect(Math.abs(mercX(lon) - before.x) * before.scale).toBeLessThan(1);
      expect(Math.abs(mercY(lat) - before.y) * before.scale).toBeLessThan(1);
    } finally {
      await ctx.close();
    }
  });
}

test('desktop: MapLibre loads by itself once the page is idle', async ({ page }) => {
  await page.goto('/en?t=632');
  await expect(page.getByTestId('world-map')).toHaveAttribute('data-status', 'ready', {
    timeout: 60_000,
  });
  await expect(page.getByTestId('map-poster')).toHaveAttribute('data-hidden', 'true');
});
