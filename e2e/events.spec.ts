import { expect, test, type Page } from '@playwright/test';

/**
 * Century events (first batch, 601–1300 CE): the Events lane, the events panel under the
 * timeline, opening an event, and screenshots at six moments in EN + AR. Religious (R) and
 * sensitive (S) drafts are hidden in a production build (shown with ATLAS_SHOW_DRAFTS=1).
 */

const DRAFTS = process.env.ATLAS_SHOW_DRAFTS === '1';
const HIDDEN_DRAFTS = ['battle-of-karbala', 'farewell-pilgrimage', 'uthmanic-codex'];

test.use({ viewport: { width: 1440, height: 900 } });

async function ready(page: Page) {
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-hydrated', 'true', {
    timeout: 30_000,
  });
  const panel = page.getByTestId('events-panel');
  await expect(panel).toBeVisible({ timeout: 30_000 });
  await expect(
    panel.getByTestId('events-panel-grid').or(panel.getByTestId('events-panel-empty')),
  ).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
}

const cards = (page: Page) => page.locator('[data-testid="events-panel-grid"] [data-event]');

/** No two lane labels or group counts overlap (boxes shrunk by half a pixel for rounding). */
async function labelsApart(page: Page) {
  const boxes = await page
    .locator('[data-testid="lane-events"] :is([data-lane-label], [data-lane-count])')
    .evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        return { l: r.left, r: r.right, t: r.top, b: r.bottom, id: e.textContent };
      }),
    );
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]!;
      const b = boxes[j]!;
      const overlap = a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
      expect(overlap, `"${a.id}" overlaps "${b.id}"`).toBe(false);
    }
}

for (const locale of ['en', 'ar'] as const) {
  test(`events panel and lane at 1258 (${locale})`, async ({ page }) => {
    await page.goto(`/${locale}?t=1258`);
    await ready(page);
    const panel = page.getByTestId('events-panel');
    await expect(panel).toHaveAttribute('data-century', '13');
    // Every event of the 13th century is published (no R/S there); ten are the top ten.
    await expect(cards(page)).toHaveCount(14);
    await expect(panel.locator('[data-top-ten]')).toHaveCount(10);
    // Cards are in date order.
    const ids = await cards(page).evaluateAll((els) =>
      els.map((e) => e.getAttribute('data-event')),
    );
    expect(ids[0]).toBe('sack-of-constantinople-1204');
    expect(ids).toContain('siege-of-baghdad-1258');

    // The lane never shows an item above the zoom's tier.
    const lane = page.getByTestId('lane-events');
    const maxTier = Number(await lane.getAttribute('data-max-tier'));
    const tiers = await lane
      .locator('[data-event]')
      .evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-tier'))));
    for (const t of tiers) expect(t).toBeLessThanOrEqual(maxTier);
    await labelsApart(page);

    // Filters: Islamic sources only keeps fewer cards, all from the tradition.
    await page.getByTestId('events-filter-tradition').selectOption('islamic');
    const islamic = await cards(page).count();
    expect(islamic).toBeGreaterThan(0);
    expect(islamic).toBeLessThan(14);
    await page.getByTestId('events-filter-tradition').selectOption('all');

    // Opening a card: time moves to its start, the Chronicle shows it with its quotes.
    await cards(page).and(page.locator('[data-event="siege-of-baghdad-1258"]')).click();
    await expect(page).toHaveURL(/[?&]t=1258\b/);
    const details = page.getByTestId('event-details');
    await expect(details).toBeVisible();
    const quotes = details.getByTestId('event-quotes').locator('li');
    await expect(quotes).toHaveCount(2);
    // Ibn Kathīr's words, checked by code point (never trust a terminal with Arabic).
    const arabic = await quotes.allTextContents();
    const cps = (s: string) => [...s].map((c) => c.codePointAt(0)!);
    const fiha = [0x641, 0x64a, 0x647, 0x627]; // فيها
    expect(arabic.some((q) => cps(q).join(',').includes(fiha.join(',')))).toBe(true);
  });

  test(`religious and sensitive drafts in the 7th century (${locale})`, async ({ page }) => {
    await page.goto(`/${locale}?t=632`);
    await ready(page);
    await expect(page.getByTestId('events-panel')).toHaveAttribute('data-century', '7');
    const ids = await cards(page).evaluateAll((els) =>
      els.map((e) => e.getAttribute('data-event')),
    );
    for (const id of HIDDEN_DRAFTS) expect(ids.includes(id)).toBe(DRAFTS);
    expect(ids).toContain('battle-of-the-yarmuk');
  });

  for (const width of [375, 768, 1280, 1920]) {
    test(`events lane labels apart, no sideways scroll at ${width}px (${locale})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/${locale}?t=1100`);
      await ready(page);
      await labelsApart(page);
      // Once the layout has settled (cards still entering can stick out for a moment).
      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ),
        )
        .toBeLessThanOrEqual(1);
    });
  }

  for (const [t, name] of [
    ['-2500', '2500bce'],
    ['-500', '500bce'],
    ['632', '632'],
    ['1258', '1258'],
    ['1492', '1492'],
    ['1945', '1945'],
  ] as const) {
    test(`screenshot events-${locale}-${name}`, async ({ page }) => {
      await page.goto(`/${locale}?t=${t}`);
      await ready(page);
      await page.getByTestId('events-panel').scrollIntoViewIfNeeded();
      await page.screenshot({
        path: `docs/screenshots/events-${locale}-${name}.png`,
        fullPage: true,
      });
    });
  }
}
