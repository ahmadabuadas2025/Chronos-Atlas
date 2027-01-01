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

test('Ubaid sits in the Asia row ("+N" where four traditions overlap); ranges and deep time', async ({
  page,
}) => {
  // 7000 BCE = 9,025 years ago. The Asia row (Mesopotamia, Elam, Indus, China) has more
  // parallel sequences than its two rows: Ubaid is named in a "+N" group with its range.
  await ready(page, '/en?t=-9.025ka');
  const asia = page.locator('[data-civ-row="asia"]');
  const named = await asia
    .locator('button')
    .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? '').join(' | '));
  expect(named).toMatch(/Ubaid \(8,525 years ago – 3800 BCE\)/);

  // A start given as a range is striped and said in the name (Great Zimbabwe: 11th century).
  await page.goto('/en?t=1200');
  const zim = page.locator('[data-civ-row="africa"] [data-period="great-zimbabwe"]');
  await expect(zim).toHaveAttribute('data-start-range', '');
  await expect(zim.locator('[data-start-range-mark]')).toBeAttached();
  await expect(zim).toHaveAttribute('aria-label', /began between 1001 CE and 1100 CE/);
  // Oceania has two band rows: Tonga shares the crowded stretch after 1788 (Aboriginal
  // peoples, Tonga and the colony of New South Wales at once), so it is named in a "+N" band.
  const oceania = await page
    .locator('[data-civ-row="oceania"] button')
    .evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') ?? '').join(' | '));
  expect(oceania).toMatch(/Tonga/);

  // A band in deep time moves time there (Aboriginal Australians, 65,000 years ago).
  await page.locator('[data-zone="deep"]').click();
  await page.locator('[data-civ-row="oceania"] [data-period="aboriginal-australians"]').click();
  await expect(page).toHaveURL(/t=-65ka/);
});
