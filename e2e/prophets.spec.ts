import { expect, test, type Page } from '@playwright/test';

/**
 * The 25 prophets named in the Qur'an on the timeline and the map: three dating tiers
 * (historical, traditional range, order only), the legend, the profile with its sources, and
 * the traditional-location stars. All religious drafts: these run against a build made with
 * ATLAS_SHOW_DRAFTS=1 (see CLAUDE.md); a production build shows none of it.
 */
const DRAFTS = process.env.ATLAS_SHOW_DRAFTS === '1';

test.use({ viewport: { width: 1440, height: 900 } });

async function ready(page: Page) {
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-hydrated', 'true', {
    timeout: 30_000,
  });
  // 'empty': a moment without recorded borders (before 3400 BCE) is drawn, just empty.
  await expect(page.getByTestId('world-map')).toHaveAttribute('data-status', /^(ready|empty)$/, {
    timeout: 30_000,
  });
  await page.evaluate(() => document.fonts.ready);
}

/** Labels of the Prophets lane by row: none may overlap another in its row, all inside. */
async function expectLabelsApart(page: Page) {
  const rows = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="lane-prophets"]')!;
    const box = el.getBoundingClientRect();
    const out: Record<string, { l: number; r: number; text: string }[]> = {};
    for (const s of el.querySelectorAll<HTMLElement>('[data-lane-label]')) {
      const r = s.getBoundingClientRect();
      (out[s.dataset.row!] ??= []).push({ l: r.left, r: r.right, text: s.textContent ?? '' });
    }
    return { out, l: box.left, r: box.right };
  });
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
  return Object.keys(rows.out).length;
}

const ZOOM_IN = { en: 'Zoom in', ar: 'تكبير' } as const;

test.describe('drafts shown', () => {
  test.describe.configure({ timeout: 90_000 });
  test.skip(!DRAFTS, 'religious drafts: run with ATLAS_SHOW_DRAFTS=1');

  for (const locale of ['en', 'ar'] as const) {
    test(`Prophets lane (${locale}): three tiers, labels apart on ≤ 3 rows at every zoom`, async ({
      page,
    }) => {
      await page.goto(`/${locale}?t=-1400`);
      await ready(page);
      const lane = page.getByTestId('lane-prophets');
      await expect(lane.locator('[data-tier="historical"]')).toHaveCount(1, { timeout: 30_000 });
      // Before Ibrahim: Adam, Idris, Nuh, Hud, Salih in one dashed, labelled band.
      const band = lane.locator('[data-order-band="before-first"]');
      await expect(band).toHaveAttribute('data-members', 'adam idris nuh hud salih');
      if (locale === 'en') await expect(band).toContainText('dates unknown');
      await expect(page.getByTestId('prophet-legend')).toBeVisible();
      for (const zone of ['all', 'history'] as const) {
        await page.click(`[data-zone="${zone}"]`);
        expect(await expectLabelsApart(page)).toBeLessThanOrEqual(3);
      }
      for (let i = 0; i < 4; i++) {
        await page.getByRole('button', { name: ZOOM_IN[locale], exact: true }).first().click();
        expect(await expectLabelsApart(page)).toBeLessThanOrEqual(3);
      }
      // Zoomed on the second millennium BCE: Musa is a traditional range, chosen by its dot.
      const musa = lane.locator('[data-lane-item="musa"]');
      await expect(musa).toHaveAttribute('data-tier', 'traditional');
      if (locale === 'en')
        await expect(musa).toHaveAttribute('title', /not a historical date.*Jewish tradition/);
      await page.screenshot({ path: `docs/screenshots/prophets-lane-${locale}.png` });

      // Profile: medallion only, Qur'an references, the dating tier and its sources.
      await musa.click();
      const profile = page.getByTestId('figure-profile');
      await expect(profile).toBeVisible();
      await expect(profile.locator('img')).toHaveCount(0);
      await expect(profile.getByTestId('quran-refs')).toBeVisible();
      await expect(profile.getByTestId('prophet-dating')).toHaveAttribute(
        'data-tier',
        'traditional',
      );
      await expect(profile.getByTestId('dating-views').locator('li')).toHaveCount(4);
      await expect(profile.getByTestId('prophet-places').locator('li')).toHaveCount(3);
      await page.screenshot({ path: `docs/screenshots/prophets-profile-${locale}.png` });
    });
  }

  test('an order-only prophet opens without moving time (a year would date him)', async ({
    page,
  }) => {
    await page.goto('/en?t=-4000');
    await ready(page);
    const before = await page.getByRole('slider').getAttribute('aria-valuetext');
    await page.click('[data-zone="history"]');
    // Adam and Nuh share one group button at this zoom; one step in, Idris stands alone.
    await expect(page.locator('[data-lane-group][data-members~="adam"]')).toBeAttached();
    await page.getByRole('button', { name: 'Zoom in', exact: true }).first().click();
    const idris = page.locator('[data-lane-item="idris"]');
    await expect(idris).toHaveAttribute('data-tier', 'order');
    await expect(idris).toHaveAttribute('title', /order only.*scripture gives no date/i);
    await idris.click();
    await expect(page.getByTestId('prophet-dating')).toHaveAttribute('data-tier', 'unknown');
    expect(await page.getByRole('slider').getAttribute('aria-valuetext')).toBe(before);
  });

  test('map stars: inside a prophet’s band, all of them in the Abrahamic prophets focus', async ({
    page,
  }) => {
    await page.goto('/en?t=-850');
    await ready(page);
    const list = page.getByTestId('prophet-stars').locator('li');
    await expect(list).toHaveText([
      'Ilyas: Baalbek',
      'al-Yasa: Baalbek',
      'Dawud: Jerusalem (Bayt al-Maqdis)',
      'Sulayman: Jerusalem (Bayt al-Maqdis)',
    ]);
    await expect(page.getByTestId('prophet-stars').locator('[data-certainty="low"]')).toHaveCount(
      4,
    );
    // 1000 CE: no prophet's band.
    await page.goto('/en?t=1000');
    await ready(page);
    await expect(page.getByTestId('prophet-stars')).toHaveCount(0);
    // Prophets focus: every place, order-only prophets included (Adam: traditions differ).
    await page.goto('/en?t=1000&focus=prophets');
    await ready(page);
    await expect(page.getByTestId('prophet-stars').locator('li')).toHaveCount(34);
    await expect(
      page.getByTestId('prophet-stars').locator('[data-star="adam/india"]'),
    ).toBeAttached();
    // The live map draws the same 34 stars (it loads on the first touch of the map).
    await page.locator('#map-stage').click({ position: { x: 40, y: 200 } });
    await expect(page.locator('[data-prophet-stars="34"]')).toBeAttached({ timeout: 60_000 });
    await page.getByTestId('world-map').scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'docs/screenshots/prophets-stars-en.png' });
  });
});

test('production build: no prophet drafts on the lane or the map', async ({ page }) => {
  test.skip(DRAFTS, 'checks the build without drafts');
  await page.goto('/en?t=-850&focus=prophets');
  await ready(page);
  await expect(page.getByTestId('lane-prophets').locator('[data-lane-item]')).toHaveCount(0);
  await expect(page.getByTestId('prophet-stars')).toHaveCount(0);
});
