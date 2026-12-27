import { expect, test } from '@playwright/test';

/**
 * The cinematic intro is opt-in (phase 14): it never plays by itself; the deep-time page's
 * "Watch the origin of everything" button opens it; Skip and Escape end it and focus returns
 * to the button; no button while animations are off.
 */
test.describe('intro', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('never plays by itself, on any page', async ({ page }) => {
    for (const url of ['/en', '/en/deep-time', '/ar']) {
      await page.goto(url);
      await page.waitForTimeout(2500);
      await expect(page.getByTestId('intro')).toHaveCount(0);
    }
  });

  test('the deep-time button opens it; Skip ends it and focus returns to the button', async ({
    page,
  }) => {
    await page.goto('/en/deep-time');
    const open = page.getByTestId('intro-open');
    await expect(open).toHaveText('Watch the origin of everything');
    await open.click();
    const intro = page.getByTestId('intro');
    await expect(intro).toBeVisible();
    await expect(page.getByTestId('intro-skip')).toBeFocused();
    await page.screenshot({ path: 'docs/screenshots/intro-en.png' });
    await page.getByTestId('intro-skip').click();
    await expect(intro).toHaveCount(0);
    await expect(open).toBeFocused();
  });

  test('Escape skips it (Arabic)', async ({ page }) => {
    await page.goto('/ar/deep-time');
    // "Watch the origin of everything", checked by code point.
    await expect(page.getByTestId('intro-open')).toHaveText('شاهد أصل كل شيء');
    await page.getByTestId('intro-open').click();
    await expect(page.getByTestId('intro')).toBeVisible();
    await page.screenshot({ path: 'docs/screenshots/intro-ar.png' });
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('intro')).toHaveCount(0);
  });

  test('it ends by itself', async ({ page }) => {
    await page.goto('/en/deep-time');
    await page.getByTestId('intro-open').click();
    await expect(page.getByTestId('intro')).toBeVisible();
    await expect(page.getByTestId('intro')).toHaveCount(0, { timeout: 20_000 });
  });
});

test.describe('intro under reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('no button, never plays', async ({ page }) => {
    await page.goto('/en/deep-time');
    await page.waitForTimeout(1500);
    await expect(page.getByTestId('intro-open')).toHaveCount(0);
    await expect(page.getByTestId('intro')).toHaveCount(0);
  });
});
