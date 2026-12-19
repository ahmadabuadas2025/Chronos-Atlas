import { expect, test } from '@playwright/test';

/** Phase 10: the cinematic intro (first visit only, skippable, never under reduced motion). */

const fresh = { storageState: { cookies: [], origins: [] } };

test.describe('intro', () => {
  test.use({ ...fresh, viewport: { width: 1440, height: 900 } });

  test('plays on the first visit after the page has painted; Skip ends it for good', async ({
    page,
  }) => {
    await page.goto('/en');
    // The page is there first; the intro comes after (idle), on top.
    await expect(page.locator('h1')).toBeVisible();
    const intro = page.getByTestId('intro');
    await expect(intro).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('intro-skip')).toBeFocused();
    await page.screenshot({ path: 'docs/screenshots/intro-en.png' });
    await page.getByTestId('intro-skip').click();
    await expect(intro).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('chronos-intro-seen'))).toBe('1');
    await page.reload();
    await page.waitForTimeout(2500);
    await expect(intro).toHaveCount(0);
  });

  test('Escape skips it (Arabic)', async ({ page }) => {
    await page.goto('/ar');
    await expect(page.getByTestId('intro')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('intro-skip')).toHaveText('تخطَّ المقدمة');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('intro')).toHaveCount(0);
  });

  test('it ends by itself and hands over to the map', async ({ page }) => {
    await page.goto('/en');
    await expect(page.getByTestId('intro')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId('intro')).toHaveCount(0, { timeout: 20_000 });
    await expect(page.getByTestId('world-map')).toBeVisible();
  });
});

test.describe('intro under reduced motion', () => {
  test.use({ ...fresh, reducedMotion: 'reduce' });

  test('never plays', async ({ page }) => {
    await page.goto('/en');
    await expect(page.locator('h1')).toBeVisible();
    await page.waitForTimeout(3000);
    await expect(page.getByTestId('intro')).toHaveCount(0);
  });
});
