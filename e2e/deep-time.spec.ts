import { expect, test, type Page } from '@playwright/test';
import { RELIGIOUS_SHOWN } from './religious';

/** Phase 10: the deep-time view, its sacred lane and the seam into recorded history. */

test.use({ viewport: { width: 1440, height: 900 } });

/** Axis labels stay inside the track and never overlap. */
async function expectTicksApart(page: Page) {
  const r = await page.evaluate(() => {
    const track = document.querySelector('[data-testid="deep-scale"] [data-tick]')!.parentElement!;
    const box = track.getBoundingClientRect();
    const ticks = [...track.querySelectorAll('[data-tick]')].map((e) => e.getBoundingClientRect());
    return { box: [box.left, box.right], ticks: ticks.map((t) => [t.left, t.right]) };
  });
  const ticks = r.ticks.sort((a, b) => a[0]! - b[0]!);
  expect(ticks.length).toBeGreaterThan(2);
  for (const t of ticks) {
    expect(t[0]).toBeGreaterThanOrEqual(r.box[0]! - 0.5);
    expect(t[1]).toBeLessThanOrEqual(r.box[1]! + 0.5);
  }
  for (let i = 1; i < ticks.length; i++) expect(ticks[i]![0]).toBeGreaterThan(ticks[i - 1]![1]!);
}

async function ready(page: Page) {
  await expect(page.getByTestId('deep-scale')).toBeVisible();
  await expect(page.locator('[data-hydrated="true"]')).toHaveCount(1, { timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  // With DEEP_TIME_SCENES the page opens on the scene; these tests work on the log scale.
  const scale = page.getByTestId('scene-view').getByRole('button', { name: /Scale|المقياس/ });
  if (await scale.count()) await scale.click();
}

for (const locale of ['en', 'ar'] as const) {
  test(`deep time (${locale}): log scale, eons, spans, clusters split, marker card`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`/${locale}/deep-time`);
    await ready(page);
    // Opens at the Big Bang, written into the URL.
    await expect(page).toHaveURL(/[?&]t=-13\.8Ga/);
    await expect(page.getByTestId('deep-now')).toBeVisible();
    await expect(page.getByTestId('deep-scale')).toHaveAttribute('data-view', '0.0000,1.0000');
    await expect(page.locator('[data-era]')).toHaveCount(9);
    await expect(page.getByTestId('deep-band-great-oxidation')).toBeVisible();
    await expectTicksApart(page);
    await page.screenshot({ path: `docs/screenshots/deep-time-${locale}.png` });

    // The Solar System and the Earth (4.567 and 4.54 Ga) share a cluster at full view;
    // choosing it zooms in until they separate.
    const cluster = page.locator('[data-testid="deep-cluster"][data-ids~="earth"]');
    await expect(cluster).toBeVisible();
    await expect(cluster).toHaveAttribute('data-ids', /solar-system/);
    await expect(page.getByTestId('deep-marker-earth')).toHaveCount(0);
    for (let i = 0; i < 4 && !(await page.getByTestId('deep-marker-earth').count()); i++) {
      const c = page.locator('[data-testid="deep-cluster"][data-ids~="earth"]');
      if (await c.count()) await c.click();
      await page.waitForTimeout(600);
    }
    await expect(page.getByTestId('deep-marker-earth')).toBeVisible();
    await expect(page.getByTestId('deep-marker-solar-system')).toBeVisible();
    await expectTicksApart(page);
    await page.screenshot({ path: `docs/screenshots/deep-time-${locale}-split.png` });

    // A marker: time moves there and its card opens in the Chronicle with range, sources
    // and its licensed picture.
    await page.getByRole('button', { name: locale === 'en' ? 'Whole span' : 'المدى كله' }).click();
    await page.getByTestId('deep-marker-big-bang').click();
    await expect(page).toHaveURL(/[?&]t=-13\.787Ga/);
    const card = page.getByTestId('chronicle-event-detail');
    await expect(card).toHaveAttribute('data-id', 'big-bang');
    await expect(card.getByTestId('event-range')).toBeVisible();
    const img = card.getByTestId('chronicle-image');
    await expect(img).toBeVisible();
    await expect(img).toContainText(/Public domain/);
    await page.screenshot({ path: `docs/screenshots/deep-time-${locale}-card.png` });
    expect(errors).toEqual([]);
  });

  test(`sacred lane (${locale}): ordered, undated, no images; unreviewed records hidden`, async ({
    page,
  }) => {
    await page.goto(`/${locale}/deep-time`);
    await ready(page);
    const lane = page.getByTestId('sacred-lane');
    await expect(lane.getByTestId('sacred-note')).toBeVisible();
    await expect(lane.locator('img, canvas')).toHaveCount(0);
    // The sacred steps show once approved (or in a drafts build); unapproved ones never do.
    if (RELIGIOUS_SHOWN) {
      const ids = await lane
        .locator('[data-step]')
        .evaluateAll((els) => els.map((e) => e.getAttribute('data-step')));
      expect(ids.slice(0, 5)).toEqual([
        'sacred-creation',
        'sacred-adam',
        'sacred-shith',
        'sacred-idris',
        'sacred-nuh',
      ]);
      expect(ids).toHaveLength(27);
      expect(ids.at(-1)).toBe('sacred-muhammad');
      // Ayyub, Dhul-Kifl, Yunus: order uncertain; Dhul-Kifl's note on his debated prophethood.
      await expect(lane.getByTestId('sacred-uncertain')).toHaveCount(3);
      await expect(
        lane.locator('[data-step="sacred-dhulkifl"]').getByTestId('sacred-step-note'),
      ).toBeVisible();
      await expect(
        lane.locator('[data-step="sacred-hud"]').getByTestId('sacred-order'),
      ).toContainText(locale === 'ar' ? '١:١١٩' : '1:119');
      // Verses are fetched on request (API mocked here) and credited; never stored.
      await page.route('https://api.alquran.cloud/**', (route) =>
        route.fulfill({
          json: {
            code: 200,
            data: [
              { ayahs: [{ numberInSurah: 30, text: 'TEST-AR' }] },
              { ayahs: [{ numberInSurah: 30, text: 'TEST-EN' }] },
            ],
          },
        }),
      );
      const adam = lane.locator('[data-step="sacred-adam"]');
      await adam.getByTestId('quran-toggle').first().click();
      const verses = adam.getByTestId('quran-verses').first();
      await expect(verses).toHaveAttribute('data-state', 'ok');
      await expect(verses.locator('[lang="ar"]').first()).toHaveText('TEST-AR');
      await expect(verses.getByTestId('quran-credit')).toContainText(
        locale === 'en' ? 'Tanzil' : 'تنزيل',
      );
    } else {
      await expect(lane.getByTestId('sacred-empty')).toBeVisible();
      await expect(lane.locator('[data-step]')).toHaveCount(0);
    }
  });
}

test('the seam: deep time zooms on into recorded history at 5000 BCE, focus kept', async ({
  page,
}) => {
  await page.goto('/en/deep-time?t=-300ka&focus=islam');
  await ready(page);
  await page.getByTestId('deep-to-history').click();
  await expect(page).toHaveURL(/\/en\?t=-5000&focus=islam$/, { timeout: 15_000 });
  await expect(page.getByTestId('world-map')).toBeVisible();
});

test('the seam under reduced motion is a plain jump', async ({ browser }) => {
  const ctx = await browser.newContext({
    reducedMotion: 'reduce',
    viewport: { width: 1440, height: 900 },
  });
  try {
    const page = await ctx.newPage();
    await page.goto('/en/deep-time');
    await ready(page);
    await page.getByTestId('deep-to-history').click();
    await expect(page).toHaveURL(/\/en\?t=-5000$/, { timeout: 15_000 });
  } finally {
    await ctx.close();
  }
});
