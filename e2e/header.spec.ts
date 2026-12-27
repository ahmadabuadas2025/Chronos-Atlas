import { expect, test, type Page } from '@playwright/test';

/** The header's main row holds everything on one line when its height is a single control row. */
async function headerRowIsSingleLine(page: Page) {
  return page.evaluate(() => {
    const row = document.querySelector('header > div');
    if (!row) return { single: false, height: 0 };
    const children = Array.from(row.children).filter(
      (el) => (el as HTMLElement).offsetParent !== null,
    ) as HTMLElement[];
    const tops = children.map((el) => el.getBoundingClientRect().top);
    const bottoms = children.map((el) => el.getBoundingClientRect().bottom);
    const minBottom = Math.min(...bottoms);
    // Every item starts above the bottom of the shortest item: they share one line.
    return {
      single: tops.every((t) => t < minBottom),
      height: row.getBoundingClientRect().height,
    };
  });
}

for (const locale of ['en', 'ar'] as const) {
  for (const width of [1280, 1440, 1920]) {
    test(`header fits on one row: ${locale} @ ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/${locale}?focus=islam`);
      await page.evaluate(() => document.fonts.ready);
      const { single, height } = await headerRowIsSingleLine(page);
      expect(single).toBe(true);
      expect(height).toBeLessThan(64);
      await expect(page.locator('#site-search')).toBeVisible();
      // No horizontal overflow.
      // On failure, name what sticks out past the edge.
      const overflow = await page.evaluate(() => {
        const cw = document.documentElement.clientWidth;
        if (document.documentElement.scrollWidth <= cw) return [];
        return [...document.querySelectorAll('body *')]
          .filter((el) => el.getBoundingClientRect().right > cw + 0.5)
          .slice(0, 8)
          .map(
            (el) =>
              `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}[${el.getAttribute('data-testid') ?? ''}] .${String((el as HTMLElement).className).slice(0, 60)} right=${Math.round(el.getBoundingClientRect().right)} text=${(el.textContent ?? '').trim().slice(0, 40)}`,
          );
      });
      expect(overflow, `sticks out at ${width}px`).toEqual([]);
    });
  }

  test(`search collapses to an icon below 1280px: ${locale}`, async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 900 });
    await page.goto(`/${locale}`);
    await expect(page.locator('#site-search')).toBeHidden();
    const toggle = page.locator('header button[aria-controls]').first();
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(page.locator('#site-search-pop')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#site-search-pop')).toHaveCount(0);
    await expect(toggle).toBeFocused();
  });

  test(`nav collapses into a menu below 900px: ${locale}`, async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 900 });
    await page.goto(`/${locale}`);
    const menuButton = page.locator('header button[aria-expanded]').last();
    await expect(menuButton).toBeVisible();
    // Desktop nav and chips are hidden.
    await expect(page.locator('header > div nav')).toBeHidden();
    await menuButton.click();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    const menuNav = page.locator('header > div + div nav, header [id] nav').first();
    await expect(menuNav).toBeVisible();
    await expect(menuNav.getByRole('link').first()).toBeVisible();
  });
}
