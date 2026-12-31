import { expect, test, type Page } from '@playwright/test';

/**
 * One selection (lib/store/selection.ts): the last click anywhere decides what the Chronicle
 * shows. Bug (live site, Edge, 2026-12-31): after a prophet was opened, a click on the map left
 * the sidebar on the prophet's profile. Runs in every browser project (the core set) and,
 * read-only, against a deployment with PREVIEW_URL.
 */

test.use({ viewport: { width: 1440, height: 900 } });

// Central Iran: the Sasanian Empire in 632, with no city of the overview packs near it.
const POLITY_POINT = [56, 32.5] as const;
const MECCA = [39.826, 21.4225] as const;

async function ready(page: Page) {
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-hydrated', 'true', {
    timeout: 45_000,
  });
  await expect(page.getByTestId('world-map')).toHaveAttribute('data-status', 'ready', {
    timeout: 45_000,
  });
  await expect(page.locator('[data-key-figure]').first()).toBeVisible({ timeout: 30_000 });
  await page.waitForFunction(() => '__atlasProject' in window, null, { timeout: 30_000 });
}

/** Screen position of a longitude/latitude on the live map (automation-only hook). */
async function project(page: Page, [lon, lat]: readonly [number, number]) {
  return page.evaluate(
    ([lo, la]) =>
      (
        window as unknown as {
          __atlasProject: (lon: number, lat: number) => { x: number; y: number };
        }
      ).__atlasProject(lo, la),
    [lon, lat] as const,
  );
}

/** What the Chronicle shows: the selected tab, the heading of what is open, the tab labels. */
async function shown(page: Page) {
  await expect(page.getByTestId('chronicle')).toHaveAttribute('data-stale', 'false');
  return page.evaluate(() => {
    const c = document.querySelector('[data-testid="chronicle"]')!;
    const head =
      document.getElementById('figure-profile-name') ??
      document.getElementById('event-detail-title') ??
      document.getElementById('selection-title') ??
      document.getElementById('polity-panel-title');
    return {
      tab: c.querySelector('[role="tab"][aria-selected="true"]')?.id ?? '',
      heading: head?.textContent?.trim() ?? '',
      tabs: [...c.querySelectorAll('[role="tab"]')].map((t) => t.textContent ?? ''),
    };
  });
}

/** Documents, Images and People each show as many cards as their tab says (or the empty note). */
async function tabsMatchCounts(page: Page) {
  const panel = page.locator('#chronicle-panel');
  for (const [tab, card] of [
    ['documents', 'chronicle-document'],
    ['images', 'chronicle-image'],
    ['people', 'chronicle-figure'],
  ] as const) {
    await page.locator(`#chronicle-tab-${tab}`).click();
    await expect(panel).toHaveAttribute('aria-busy', 'false');
    const label = (await page.locator(`#chronicle-tab-${tab}`).textContent()) ?? '';
    const digits = label.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
    const n = Number(/(\d+)\s*$/.exec(digits)?.[1] ?? '0');
    await expect(panel.getByTestId(card)).toHaveCount(n);
  }
}

for (const locale of ['en', 'ar'] as const)
  test(`prophet → polity → city → band → event → Back ×2 (${locale})`, async ({ page }) => {
    await page.goto(`/${locale}?t=632&focus=islam`);
    await ready(page);
    const seen: { tab: string; heading: string }[] = [];
    const step = async (tab: string) => {
      const s = await shown(page);
      expect(s.tab).toBe(`chronicle-tab-${tab}`);
      expect(s.heading).not.toBe('');
      for (const before of seen.slice(-1))
        expect(s.heading, `heading after ${before.heading}`).not.toBe(before.heading);
      seen.push(s);
      return s;
    };

    // 1. A prophet (Key figures): People, his profile.
    await page.locator('[data-key-figure="muhammad"]').click();
    await expect(page.getByTestId('figure-profile')).toBeVisible();
    await step('people');

    // 2. A polity on the map: Overview with the polity, no profile left behind.
    const c = await project(page, POLITY_POINT);
    await page.mouse.click(c.x, c.y);
    await expect(page.getByTestId('polity-panel')).toBeVisible();
    // The polity under the pointer, not one elsewhere (a replayed click once queried the
    // map with a plain {x, y} and picked the Eastern Roman Empire here).
    await expect(page).toHaveURL(/[?&]p=sasanian-empire(&|$)/);
    await expect(page.getByTestId('figure-profile')).toHaveCount(0);
    await step('overview');
    await tabsMatchCounts(page);

    // 3. A city (the Islamic focus marks Mecca): its card.
    const m = await project(page, MECCA);
    await page.mouse.click(m.x, m.y);
    await expect(page.getByTestId('selection-card')).toHaveAttribute('data-kind', 'city');
    await expect(page.getByTestId('polity-panel')).toHaveCount(0);
    const city = await step('overview');

    // 4. A band on the timeline (Islamic eras): its card.
    await page.getByTestId('lane-islamic-eras').locator('button[data-period]').first().click();
    await expect(page.getByTestId('selection-card')).toHaveAttribute('data-kind', 'civilization');
    const band = await step('overview');

    // 5. An event (Top events): its detail.
    await page.getByTestId('top-event').first().click();
    await expect(page.locator('#event-detail-title')).toBeVisible();
    await expect(page.getByTestId('selection-card')).toHaveCount(0);
    await step('overview');
    await tabsMatchCounts(page);

    // Back ×2: the band, then the city.
    await page.locator('#chronicle-tab-overview').click();
    await page.getByTestId('chronicle-back').first().click();
    await expect(page.getByTestId('selection-card')).toHaveAttribute('data-kind', 'civilization');
    expect((await shown(page)).heading).toBe(band.heading);
    await page.getByTestId('chronicle-back').first().click();
    await expect(page.getByTestId('selection-card')).toHaveAttribute('data-kind', 'city');
    expect((await shown(page)).heading).toBe(city.heading);
  });

test('an undated prophet from search, then a map click: the profile closes (en)', async ({
  page,
}) => {
  await page.goto('/en?t=632');
  await ready(page);
  await page.getByRole('combobox').first().fill('Nuh');
  await page.getByRole('option').first().click();
  await expect(page.getByTestId('figure-profile')).toBeVisible();
  const c = await project(page, POLITY_POINT);
  await page.mouse.click(c.x, c.y);
  await expect(page.getByTestId('figure-profile')).toHaveCount(0);
  await expect(page.getByTestId('polity-panel')).toBeVisible();
  // Empty map (the open sea): back to the year overview.
  const sea = await project(page, [-30, 30]);
  await page.mouse.click(sea.x, sea.y);
  await expect(page.getByTestId('polity-panel')).toHaveCount(0);
  await expect(page.locator('#chronicle-tab-overview')).toHaveAttribute('aria-selected', 'true');
});

test('a tap on the map picture before MapLibre has loaded is not lost (phone)', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(150_000);
  const phone = { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true };
  // Where Constantinople is on this viewport, from a page whose live map has loaded.
  const probe = await browser.newContext({ ...phone, baseURL });
  let at: { x: number; y: number };
  try {
    const p = await probe.newPage();
    await p.goto('/en?t=632');
    await p
      .locator('.maplibregl-canvas')
      .waitFor({ state: 'attached', timeout: 1000 })
      .catch(() => undefined);
    // Phones load MapLibre on the first touch: touch an empty corner of the timeline first.
    await p.getByTestId('world-map').dispatchEvent('pointerdown');
    await expect(p.getByTestId('world-map')).toHaveAttribute('data-status', 'ready', {
      timeout: 45_000,
    });
    await p.waitForFunction(() => '__atlasProject' in window);
    at = await project(p, POLITY_POINT);
  } finally {
    await probe.close();
  }
  const ctx = await browser.newContext({ ...phone, baseURL });
  try {
    const page = await ctx.newPage();
    await page.goto('/en?t=632');
    await expect(page.getByTestId('timeline')).toHaveAttribute('data-hydrated', 'true', {
      timeout: 45_000,
    });
    await expect(page.getByTestId('world-map')).toHaveAttribute('data-live', 'false');
    // This tap is what starts loading MapLibre; it must still select the polity under it.
    await page.touchscreen.tap(at.x, at.y);
    await expect(page).toHaveURL(/p=/, { timeout: 45_000 });
  } finally {
    await ctx.close();
  }
});
