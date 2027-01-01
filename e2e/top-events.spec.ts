import { expect, test, type Page } from '@playwright/test';

/** Phase 8: the Top events window above the timeline. */

test.use({ viewport: { width: 1440, height: 900 } });

async function ready(page: Page) {
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-hydrated', 'true', {
    timeout: 30_000,
  });
  await expect(page.getByTestId('world-map')).toHaveAttribute('data-status', 'ready', {
    timeout: 30_000,
  });
  await expect(page.getByTestId('top-event').first()).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
}

const cards = (page: Page) => page.getByTestId('top-event');

for (const locale of ['en', 'ar'] as const) {
  test(`Top events at 117 CE (${locale}): window, order, highlight, keyboard, open`, async ({
    page,
  }) => {
    await page.goto(`/${locale}?t=117`);
    await ready(page);
    // ±50 years in antiquity.
    await expect(page.getByTestId('top-events-range')).toHaveText(
      locale === 'en' ? '67 CE – 167 CE' : '٦٧ م – ١٦٧ م',
    );
    // Top six by importance, in time order; the nearest in gold.
    await expect(cards(page)).toHaveCount(3);
    const ids = await cards(page).evaluateAll((els) => els.map((e) => e.getAttribute('data-id')));
    expect(ids).toEqual(['trajans-parthian-campaign', 'death-of-trajan', 'kitos-war']);
    await expect(page.locator('[data-testid="top-event"][data-nearest="true"]')).toHaveAttribute(
      'data-id',
      'death-of-trajan',
    );
    // The diamond sits in the middle of the window.
    const bar = (await page.getByTestId('top-events-bar').boundingBox())!;
    const now = (await page.getByTestId('top-events-now').boundingBox())!;
    expect(Math.abs(now.x + now.width / 2 - (bar.x + bar.width / 2))).toBeLessThan(4);
    await page.screenshot({ path: `docs/screenshots/top-events-${locale}-117ce.png` });

    // Keyboard: cards are buttons; arrows move between them (mirrored in Arabic).
    await page.locator('[data-testid="top-event"][data-nearest="true"]').focus();
    await page.keyboard.press(locale === 'en' ? 'ArrowRight' : 'ArrowLeft');
    await expect(page.locator('[data-testid="top-event"][data-id="kitos-war"]')).toBeFocused();
    await page.keyboard.press('Home');
    await expect(
      page.locator('[data-testid="top-event"][data-id="trajans-parthian-campaign"]'),
    ).toBeFocused();

    // Open: time jumps to its start, the camera flies to its place, the Chronicle shows it.
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/[?&]t=115\b/);
    const fly = await page.locator('[data-fly-to]').getAttribute('data-fly-to');
    expect(fly).toBe('36,34'); // Levant (Wikidata P276 → P625)
    const detail = page.getByTestId('chronicle-event-detail');
    await expect(detail).toBeVisible();
    await expect(page.locator('#event-detail-title')).toBeFocused();
    await expect(detail.getByTestId('event-place')).toContainText('P276');
    await page.waitForTimeout(1800);
    await page.screenshot({ path: `docs/screenshots/top-events-${locale}-open.png` });
  });
}

test('no layout shift: the map keeps its size while the window changes and plays', async ({
  page,
}) => {
  await page.goto('/en?t=117');
  await ready(page);
  const before = await page.locator('#map-stage').boundingBox();
  const timeline = await page.getByTestId('timeline').boundingBox();
  await page.getByTestId('play').click();
  await expect(page.getByTestId('play')).toHaveAttribute('data-playing', 'true');
  await expect(page.getByTestId('top-events-now')).toHaveAttribute('data-pulsing', 'true');
  await page.waitForTimeout(1500);
  await page.getByTestId('play').click();
  await expect(page.getByTestId('play')).toHaveAttribute('data-playing', 'false');
  const label = await page.getByRole('slider').getAttribute('aria-valuetext');
  expect(label).not.toBe('117 CE'); // time moved
  expect(await page.locator('#map-stage').boundingBox()).toEqual(before);
  expect(await page.getByTestId('timeline').boundingBox()).toEqual(timeline);
});

test('an empty window collapses to one line; the map never changes size', async ({ page }) => {
  await page.goto('/en?t=117');
  await ready(page);
  await expect(page.getByTestId('top-events')).toHaveAttribute('data-collapsed', 'false');
  const map = await page.locator('#map-stage').boundingBox();
  const full = (await page.getByTestId('top-events').boundingBox())!.height;
  // The events panel under the timeline holds a different number of cards per century, so
  // the page height is compared without it.
  const height = () =>
    page.evaluate(
      () =>
        document.querySelector('main')!.scrollHeight -
        document.querySelector('[data-testid="events-panel"]')!.getBoundingClientRect().height,
    );
  const page0 = await height();
  // Same page, a moment without published events: one line, the freed height goes to the
  // spacer at the end of the column, so nothing above moves.
  await page.goto('/en?t=-4000');
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-hydrated', 'true', {
    timeout: 30_000,
  });
  const box = page.getByTestId('top-events');
  await expect(box).toHaveAttribute('data-collapsed', 'true', { timeout: 30_000 });
  await expect(page.getByTestId('top-events-empty')).toHaveText(
    'No published events in this window.',
  );
  await expect.poll(async () => (await box.boundingBox())!.height).toBeLessThan(full / 3);
  expect(await page.locator('#map-stage').boundingBox()).toEqual(map);
  await expect(page.getByTestId('events-panel-empty')).toBeVisible({ timeout: 30_000 });
  expect(Math.abs((await height()) - page0)).toBeLessThanOrEqual(1);
  // One line: the message never wraps.
  const line = await page
    .getByTestId('top-events-empty')
    .evaluate((e) => e.getClientRects().length);
  expect(line).toBe(1);
});

test('Islamic focus: the range adds the Hijri years it overlaps', async ({ page }) => {
  await page.goto('/en?t=640&focus=islam');
  await expect(page.getByTestId('top-events-range')).toHaveText('630 CE – 650 CE · 8–30 AH');
});

test('reduced motion: no pulse while playing', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/en?t=117');
  await ready(page);
  await page.getByTestId('play').click();
  await expect(page.getByTestId('top-events-now')).toHaveAttribute('data-pulsing', 'false');
  await page.getByTestId('play').click();
});
