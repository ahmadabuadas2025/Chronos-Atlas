import { expect, test, type Page } from '@playwright/test';

/**
 * Collapsible timeline lanes (lib/timeline/lanes.ts, components/timeline/LanePrefs.tsx):
 * default Eras + Civilizations + Prophets open, remembered per viewer in a cookie that the
 * server reads, so a reload paints the chosen layout straight away.
 */

async function hydrated(page: Page) {
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-hydrated', 'true', {
    timeout: 30_000,
  });
}

const toggle = (page: Page, id: string) => page.locator(`[data-lane-toggle="${id}"]`);

async function rowHeight(page: Page, lane: string) {
  return page.evaluate((id) => {
    const el =
      document.querySelector(`[data-lane-collapsed="${id}"]`) ??
      document.querySelector(
        { eras: 'ul[aria-label]', rulers: '[data-testid="lane-rulers"]' }[id] ?? '',
      );
    return el ? el.getBoundingClientRect().height : -1;
  }, lane);
}

/** Text boxes in the timeline (lane names and lane labels) never overlap each other. */
async function expectNoOverlap(page: Page) {
  const overlaps = await page.evaluate(() => {
    const root = document.querySelector('[data-testid="timeline"]')!;
    const boxes = [
      ...root.querySelectorAll<HTMLElement>('[data-lane-toggle] span, [data-lane-label]'),
    ]
      .map((el) => ({ r: el.getBoundingClientRect(), text: el.textContent ?? '' }))
      .filter((b) => b.r.width > 0 && b.r.height > 0);
    const out: string[] = [];
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!.r;
        const b = boxes[j]!.r;
        const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (x > 2 && y > 2) out.push(`${boxes[i]!.text} × ${boxes[j]!.text}`);
      }
    return out;
  });
  expect(overlaps).toEqual([]);
}

for (const locale of ['en', 'ar'] as const) {
  test(`lanes (${locale}): defaults, toggle, remembered after a reload`, async ({
    page,
    context,
  }) => {
    await page.goto(`/${locale}?t=117`);
    await hydrated(page);

    for (const id of ['eras', 'civilizations', 'prophets'])
      await expect(toggle(page, id)).toHaveAttribute('aria-expanded', 'true');
    for (const id of ['markers', 'rulers'])
      await expect(toggle(page, id)).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByTestId('lane-prophets')).toBeVisible();
    await expect(page.getByTestId('lane-rulers')).toHaveCount(0);
    await expect(page.locator('[data-lane-collapsed="markers"]')).toHaveCount(1);
    expect(await rowHeight(page, 'rulers')).toBeCloseTo(28, 0);
    await expectNoOverlap(page);

    // Open Rulers, close Eras.
    await toggle(page, 'rulers').click();
    await expect(toggle(page, 'rulers')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByTestId('lane-rulers')).toBeVisible();
    await toggle(page, 'eras').click();
    await expect(page.locator('[data-lane-collapsed="eras"]')).toHaveCount(1);
    expect(await rowHeight(page, 'eras')).toBeCloseTo(28, 0);
    await expectNoOverlap(page);

    const cookie = (await context.cookies()).find((c) => c.name === 'chronos-lanes');
    expect(cookie?.value).toBe('v2:civilizations,events,prophets,rulers');

    // The server reads the cookie: the reloaded HTML already has the chosen lanes.
    const res = await page.request.get(`/${locale}?t=117`);
    const html = await res.text();
    expect(html).toContain('data-testid="lane-rulers"');
    expect(html).toContain('data-lane-collapsed="eras"');
    await page.reload();
    await hydrated(page);
    await expect(toggle(page, 'eras')).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByTestId('lane-rulers')).toBeVisible();
    await page
      .getByTestId('timeline')
      .screenshot({ path: `docs/screenshots/lanes-collapsible-${locale}.png` });
  });
}

test('lanes on a phone: the Lanes menu toggles them', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/en?t=117');
  await hydrated(page);
  await expect(toggle(page, 'rulers')).toBeHidden();
  const menu = page.getByTestId('lanes-menu');
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  const chip = page.locator('[data-lane-chip="rulers"]');
  await expect(chip).toHaveAttribute('aria-pressed', 'false');
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('lane-rulers')).toHaveCount(1);
  const box = await chip.boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(24);
});
