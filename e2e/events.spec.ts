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
      // Once the layout has settled (the entrance itself is checked frame by frame below).
      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ),
        )
        .toBeLessThanOrEqual(1);
    });
  }

  test(`events grid: one tab stop, arrow keys (${locale})`, async ({ page }) => {
    await page.goto(`/${locale}?t=1258`);
    await ready(page);
    const all = cards(page);
    const n = await all.count();
    expect(n).toBeGreaterThan(6);
    await expect(page.locator('[data-testid="events-panel-grid"] [tabindex="0"]')).toHaveCount(1);
    await all.first().focus();
    // Towards the end of the line: right in English, left in Arabic.
    await page.keyboard.press(locale === 'ar' ? 'ArrowLeft' : 'ArrowRight');
    await expect(all.nth(1)).toBeFocused();
    await page.keyboard.press(locale === 'ar' ? 'ArrowRight' : 'ArrowLeft');
    await expect(all.first()).toBeFocused();
    await page.keyboard.press('ArrowDown'); // a row down: six columns at 1440 px
    await expect(all.nth(6)).toBeFocused();
    await page.keyboard.press('End');
    await expect(all.last()).toBeFocused();
    await page.keyboard.press('Home');
    await expect(all.first()).toBeFocused();
    // Tab leaves the grid; Shift+Tab comes back to the card focused last.
    await page.keyboard.press(locale === 'ar' ? 'ArrowLeft' : 'ArrowRight');
    await expect(all.nth(1)).toBeFocused();
    await page.keyboard.press('Tab');
    expect(
      await page.evaluate(
        () => !!document.activeElement?.closest('[data-testid="events-panel-grid"]'),
      ),
    ).toBe(false);
    await page.keyboard.press('Shift+Tab');
    await expect(all.nth(1)).toBeFocused();
  });

  test(`no sideways scroll during the entrance animation at 375px (${locale})`, async ({
    page,
  }) => {
    // Sampled every 50 ms for 1 s from the first script on the page (before hydration, fonts and
    // the first layout), then for 1 s after a jump to 2026 (the timeline handle springs there).
    // The handle once sprang in from -536 px on load: 86 px of sideways scroll in Arabic.
    await page.setViewportSize({ width: 375, height: 900 });
    await page.addInitScript(() => {
      type W = { __overflow: number[]; __span: number; __done: boolean; __sample: () => void };
      const w = window as unknown as W;
      // The 1 s window starts at the first sample the body exists for.
      w.__sample = () => {
        w.__overflow = [];
        w.__span = 0;
        w.__done = false;
        let t0 = -1;
        const tick = () => {
          const d = document.documentElement;
          if (d && document.body) {
            if (t0 < 0) t0 = performance.now();
            w.__overflow.push(d.scrollWidth - window.innerWidth);
            w.__span = performance.now() - t0;
          }
          if (t0 < 0 || performance.now() - t0 < 1000) setTimeout(tick, 50);
          else w.__done = true;
        };
        tick();
      };
      w.__sample();
    });
    // The samples, once they span the whole second (timers run late while the page hydrates,
    // so there can be fewer than 20).
    const samples = async () => {
      await page.waitForFunction(() => (window as unknown as { __done: boolean }).__done);
      const r = await page.evaluate(() => {
        const w = window as unknown as { __overflow: number[]; __span: number };
        return { list: w.__overflow, span: w.__span };
      });
      expect(r.list.length).toBeGreaterThanOrEqual(3);
      expect(r.span).toBeGreaterThanOrEqual(900);
      return r.list;
    };
    await page.goto(`/${locale}?t=1100`);
    const load = await samples();
    expect(Math.max(...load), `overflow samples on load: ${load.join(' ')}`).toBeLessThanOrEqual(0);

    await ready(page);
    await page.evaluate(() => (window as unknown as { __sample: () => void }).__sample());
    await page.getByRole('slider').first().focus();
    await page.keyboard.press('End');
    const jump = await samples();
    expect(Math.max(...jump), `overflow samples after End: ${jump.join(' ')}`).toBeLessThanOrEqual(
      0,
    );
  });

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
