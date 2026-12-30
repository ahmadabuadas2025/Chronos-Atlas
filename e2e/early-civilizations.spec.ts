import { expect, test, type Page } from '@playwright/test';

/** Earliest civilizations (data/early_cultures.json): the timeline lane and the map's points. */

async function ready(page: Page, url: string) {
  await page.goto(url);
  await expect(page.locator('[data-testid="timeline"][data-hydrated="true"]')).toBeVisible();
}

test('3000 BCE: the civilizations lane and the sites on the map (EN)', async ({ page }) => {
  await ready(page, '/en?t=-3000');
  const lane = page.getByTestId('lane-civilizations');
  await expect(lane).toBeVisible();
  // Bands or "+N" groups for what is in force now, each named with its range.
  await expect(lane.locator('button').first()).toBeVisible();
  const names = (
    await lane
      .locator('button')
      .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? ''))
  ).join(' | ');
  expect(names).toMatch(/Naqada III|Early Dynastic Egypt/);
  // Sites with a record in force: Uruk (Jemdet Nasr's neighbour), Naqada, Susa, Caral …
  const list = page.getByTestId('early-places');
  await expect(list).toContainText('Caral');
  await expect(list).toContainText('Susa');
  await expect(page.locator('[data-early-places]')).toHaveAttribute('data-early-places', /^[1-9]/);
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/screenshots/early-civilizations-en.png', fullPage: true });
});

test('9000 BCE (deep time): Göbekli Tepe and Jericho on the map', async ({ page }) => {
  await ready(page, '/en?t=-11.025ka');
  const list = page.getByTestId('early-places');
  await expect(list).toContainText('Göbekli Tepe');
  await expect(list).toContainText('Jericho');
});

test('Arabic: names and the lane in Arabic', async ({ page }) => {
  await ready(page, '/ar?t=-3000');
  await expect(page.getByTestId('lane-civilizations')).toBeVisible();
  await expect(page.getByTestId('early-places')).toContainText('كارال');
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/screenshots/early-civilizations-ar.png', fullPage: true });
});

test('a band moves time to its start, deep time included (Ubaid, 6500 BCE = 8,525 years ago)', async ({
  page,
}) => {
  // 7000 BCE = 9,025 years ago: the Ubaid band starts later, inside deep time.
  await ready(page, '/en?t=-9.025ka');
  const band = page.locator('[data-testid="lane-civilizations"] [data-period="ubaid"]');
  await expect(band).toBeVisible();
  // The source gives the start as a range (6500–6200 BCE): striped, and said in the name.
  await expect(band).toHaveAttribute('data-start-range', '');
  await expect(band.locator('[data-start-range-mark]')).toBeAttached();
  await expect(band).toHaveAttribute(
    'aria-label',
    /began between .+ years ago and .+ years ago, ended 3800 BCE/,
  );
  await band.click();
  await expect(page).toHaveURL(/t=-8\.525ka/);
});
