import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Phase 14 accessibility: axe (WCAG 2.0/2.1/2.2 A and AA) on every page in both languages,
 * a keyboard-only path through the main controls, and the map's text summary.
 */
const PAGES: [string, string, boolean][] = [
  ['world-en', '/en?t=632', true],
  ['world-ar', '/ar?t=632&focus=islam', true],
  ['country-en', '/en/country/egy?t=632', true],
  ['country-ar', '/ar/country/egy?t=1250', true],
  ['deep-time-en', '/en/deep-time?t=-66Ma', false],
  ['deep-time-ar', '/ar/deep-time?t=-66Ma', false],
  ['methodology-en', '/en/methodology', false],
  ['methodology-ar', '/ar/methodology', false],
  ['styleguide-en', '/en/styleguide', false],
  ['styleguide-ar', '/ar/styleguide', false],
  ['not-found-ar', '/ar/no-such-page', false],
];

async function settle(page: Page, map: boolean) {
  if (map)
    await expect(page.getByTestId('world-map')).toHaveAttribute('data-status', 'ready', {
      timeout: 60_000,
    });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(map ? 900 : 300);
}

for (const [name, url, map] of PAGES) {
  test(`axe: ${name} has no WCAG A/AA violations`, async ({ page }) => {
    await page.goto(url);
    await settle(page, map);
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      // MapLibre's canvas is described by the map summary region next to it.
      .exclude('.maplibregl-canvas')
      .analyze();
    const report = violations.map(
      (v) =>
        `${v.id} (${v.impact}): ${v.nodes
          .slice(0, 3)
          .map((n) => n.target.join(' '))
          .join(' | ')}`,
    );
    expect(report).toEqual([]);
  });
}

/** Press Tab until `target` has focus (keyboard only), failing after `max` presses. */
async function tabTo(page: Page, target: Locator, max = 120) {
  for (let i = 0; i < max; i++) {
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('not reached with Tab');
}

test('keyboard only: skip link, timeline, map selection, Chronicle tabs, story mode', async ({
  page,
}) => {
  test.setTimeout(120_000); // a hundred-odd key presses
  await page.goto('/en?t=630');
  await settle(page, true);
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-hydrated', 'true');

  // Skip link: first stop, jumps past the header.
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to map' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#map-stage/);

  // Timeline: the slider moves time.
  const slider = page.getByRole('slider').first();
  await tabTo(page, slider);
  await page.keyboard.press('ArrowRight');
  await expect(page).toHaveURL(/t=635(&|#|$)/);
  await page.keyboard.press('ArrowLeft');
  await expect(page).toHaveURL(/t=630(&|#|$)/);

  // Map selection: the polity list behind the count card.
  const count = page.getByTestId('map-count');
  await page.keyboard.press('Shift+Tab'); // the list can sit before or after the timeline
  await page.keyboard.press('Shift+Tab');
  try {
    await tabTo(page, count, 60);
  } catch {
    await page.locator('body').focus();
    await tabTo(page, count, 160);
  }
  await page.keyboard.press('Enter');
  await expect(count).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/[?&]p=/);
  await expect(page.getByTestId('map-summary')).toContainText('Selected:');

  // Chronicle tabs: arrows move between tabs.
  const tab = page.getByRole('tab').first();
  await tabTo(page, tab, 200);
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab').nth(1)).toBeFocused();
  await expect(page.getByRole('tab').nth(1)).toHaveAttribute('aria-selected', 'true');

  // Story mode: open, step with the arrows, Escape returns focus to the menu.
  const menu = page.getByTestId('story-menu');
  await page.locator('body').focus();
  await tabTo(page, menu, 200);
  await page.keyboard.press('Enter');
  // Focus moves to the first story (once the list has loaded).
  await expect(page.locator('[data-story]').first()).toBeFocused();
  await page.keyboard.press('Enter');
  const player = page.getByTestId('story-player');
  await expect(player).toBeVisible();
  const before = await page.getByTestId('story-count').textContent();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('story-count')).not.toHaveText(before ?? '');
  await page.keyboard.press('Escape');
  await expect(player).toHaveCount(0);
  await expect(menu).toBeFocused();
});

test('the map has a text summary of what it shows (EN and AR)', async ({ page }) => {
  await page.goto('/en?t=700&focus=islam');
  await settle(page, true);
  const summary = page.getByTestId('map-summary');
  await expect(summary).toHaveAttribute('role', 'region');
  await expect(summary).toContainText('Map at 700 CE');
  await expect(summary).toContainText(/\d+ polities drawn/);
  await expect(summary).toContainText('Largest by area:');
  await expect(summary).toContainText('Muslim-ruled');

  await page.goto('/ar/country/egy?t=1250');
  await settle(page, true);
  const ar = page.getByTestId('map-summary');
  await expect(ar).toContainText('الخريطة'); // "the map"
  await expect(ar).toContainText('تحكم البلد'); // "ruling the country"
  expect(await ar.textContent()).not.toMatch(/[0-9]/);
});
