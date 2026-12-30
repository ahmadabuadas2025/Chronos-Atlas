import { expect, test, type Page } from '@playwright/test';
import { openAllLanes } from './lanes';

// The markers and rulers lanes are closed by default (lib/timeline/lanes.ts): open them all.
test.beforeEach(({ context, baseURL }) => openAllLanes(context, baseURL));

/** Phase 7: Key figures panel and the Prophets / Rulers timeline lanes. */

test.use({ viewport: { width: 1440, height: 900 } });

async function ready(page: Page) {
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-hydrated', 'true', {
    timeout: 30_000,
  });
  await expect(page.getByTestId('world-map')).toHaveAttribute('data-status', 'ready', {
    timeout: 30_000,
  });
  await expect(page.locator('[data-key-figure]').first()).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
}

/** Labels of one lane, grouped by row: none may overlap another in its row. */
async function expectLaneLabelsApart(page: Page, lane: 'prophets' | 'rulers') {
  const rows = await page.evaluate((id) => {
    const el = document.querySelector(`[data-testid="lane-${id}"]`)!;
    const box = el.getBoundingClientRect();
    const out: Record<string, { l: number; r: number; text: string }[]> = {};
    for (const s of el.querySelectorAll<HTMLElement>('[data-lane-label]')) {
      const r = s.getBoundingClientRect();
      (out[s.dataset.row!] ??= []).push({ l: r.left, r: r.right, text: s.textContent ?? '' });
    }
    return { out, l: box.left, r: box.right };
  }, lane);
  for (const labels of Object.values(rows.out)) {
    labels.sort((a, b) => a.l - b.l);
    for (const b of labels) {
      expect(b.l, b.text).toBeGreaterThanOrEqual(rows.l - 0.5);
      expect(b.r, b.text).toBeLessThanOrEqual(rows.r + 0.5);
    }
    for (let i = 1; i < labels.length; i++)
      expect(labels[i]!.l, `${labels[i - 1]!.text} / ${labels[i]!.text}`).toBeGreaterThan(
        labels[i - 1]!.r,
      );
  }
  return Object.values(rows.out).flat().length;
}

for (const locale of ['en', 'ar'] as const) {
  test(`Key figures at 117 CE (${locale}): ranking, filters, open → profile, polity, camera`, async ({
    page,
  }) => {
    const L = {
      en: { prophets: 'Prophets', rulers: 'Caliphs & kings', all: 'All', reigning: 'reigning' },
      ar: { prophets: 'الأنبياء', rulers: 'الخلفاء والملوك', all: 'الكل', reigning: 'في الحكم' },
    }[locale];
    await page.goto(`/${locale}?t=117`);
    await ready(page);
    const panel = page.getByTestId('key-figures');
    const rows = panel.locator('[data-key-figure]');
    // Reigning first, then by Wikipedia coverage.
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toHaveAttribute('data-key-figure', 'trajan');
    await expect(rows.nth(0)).toContainText(L.reigning);
    await expect(rows.nth(1)).toHaveAttribute('data-key-figure', 'hadrian');
    // EN + AR names on every card.
    await expect(rows.nth(0).locator('[lang="ar"], [lang="en"]').first()).toBeVisible();
    // The panel sits beside the map.
    const map = (await page.locator('#map-stage').boundingBox())!;
    const box = (await panel.boundingBox())!;
    expect(Math.abs(box.y - map.y)).toBeLessThan(2);
    await page.screenshot({ path: `docs/screenshots/figures-${locale}-117ce.png` });

    // Filters: no published prophets in 117 → [NO DATA]; rulers keeps Trajan and Hadrian? (Hadrian reigns from 117.)
    await panel.getByRole('button', { name: L.prophets, exact: true }).click();
    await expect(panel.getByTestId('key-figures-empty')).toBeVisible();
    await panel.getByRole('button', { name: L.rulers, exact: true }).click();
    await expect(rows.first()).toHaveAttribute('data-key-figure', 'trajan');
    await panel.getByRole('button', { name: L.all, exact: true }).click();

    // Open Trajan: profile in the Chronicle, Roman Empire selected, camera to Rome.
    await rows.nth(0).click();
    const profile = page.getByTestId('figure-profile');
    await expect(profile).toBeVisible();
    await expect(page.locator('#figure-profile-name')).toBeFocused();
    await expect(page).toHaveURL(/[?&]p=roman-empire/);
    const fly = await page
      .getByTestId('world-map')
      .locator('[data-fly-to]')
      .getAttribute('data-fly-to');
    const [lon, lat] = fly!.split(',').map(Number);
    expect(Math.abs(lon! - 12.48)).toBeLessThan(0.5); // Rome
    expect(Math.abs(lat! - 41.89)).toBeLessThan(0.5);
    await page.waitForTimeout(1800);
    await page.screenshot({ path: `docs/screenshots/figures-${locale}-117ce-trajan.png` });
    // Back returns focus to the panel.
    await profile.getByRole('button').first().click();
    await expect(page.locator('[data-key-figure="trajan"]')).toBeFocused();
  });

  test(`Prophets and Rulers lanes (${locale}): labels on rows, never overlapping`, async ({
    page,
  }) => {
    await page.goto(`/${locale}?t=117`);
    await ready(page);
    await page.locator('[data-zone="history"]').click();
    const rulers = await expectLaneLabelsApart(page, 'rulers');
    expect(rulers).toBeGreaterThan(0);
    await expectLaneLabelsApart(page, 'prophets');
    // Zoomed in, still apart.
    for (let i = 0; i < 3; i++) {
      await page
        .getByRole('button', { name: locale === 'en' ? 'Zoom in' : 'تكبير', exact: true })
        .click();
      await expectLaneLabelsApart(page, 'rulers');
      await expectLaneLabelsApart(page, 'prophets');
    }
    // A selected polity narrows the Rulers lane to its rulers.
    await page.goto(`/${locale}?t=117&p=roman-empire`);
    await ready(page);
    await page.locator('[data-zone="history"]').click();
    const items = page.getByTestId('lane-rulers').locator('[data-lane-item]');
    await expect(items).toHaveCount(2);
    await page
      .getByTestId('timeline')
      .screenshot({ path: `docs/screenshots/lanes-${locale}-roman.png` });
    // Choosing a reign moves time to it and opens the ruler.
    await page.getByTestId('lane-rulers').locator('[data-lane-item="hadrian"]').click();
    await expect(page).toHaveURL(/[?&]t=117\b/);
    await expect(page.getByTestId('figure-profile')).toBeVisible();
  });
}

test('Islamic focus: the Rulers lane lists Muslim rulers (or says there are none published)', async ({
  page,
}) => {
  await page.goto('/en?t=640&focus=islam');
  await ready(page).catch(() => undefined);
  await expect(page.getByTestId('lane-rulers-title')).toHaveText('Muslim rulers');
  const lane = page.getByTestId('lane-rulers');
  // Religious records (the caliphs) stay hidden until approved; then the lane shows them.
  const n = await lane.locator('[data-lane-item]').count();
  if (n === 0) await expect(lane).toContainText('[NO DATA]');
});
