import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';

const EGY_PERIODS = (
  JSON.parse(readFileSync('data/country_periods.json', 'utf8')) as { iso: string }[]
).filter((p) => p.iso === 'egy').length;

/** Phase 9: the country view. */

test.use({ viewport: { width: 1440, height: 900 } });

const COUNTRIES = ['egy', 'irq', 'irn', 'sau', 'syr', 'tur', 'chn', 'ind', 'ita', 'mex'] as const;
/** Five moments across recorded history (BCE, antiquity, early Islam, medieval, modern). */
const TIMES = [-1500, 117, 640, 1250, 1900] as const;

async function ready(page: Page) {
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-hydrated', 'true', {
    timeout: 30_000,
  });
  await expect(page.getByTestId('world-map')).toHaveAttribute('data-status', /ready|empty/, {
    timeout: 30_000,
  });
  await page.evaluate(() => document.fonts.ready);
}

/** Labels of the ruling-periods lane, by row: none may overlap another in its row. */
async function expectPeriodLabelsApart(page: Page) {
  const rows = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="lane-periods"]')!;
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
  return Object.values(rows.out).flat().length;
}

for (const iso of COUNTRIES) {
  test(`${iso}: renders at ${TIMES.length} moments without errors`, async ({ page }) => {
    test.setTimeout(120_000); // five full page loads with the map
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    for (const year of TIMES) {
      await page.goto(`/en/country/${iso}?t=${year}`);
      await ready(page);
      await expect(page.getByTestId('country-name')).not.toBeEmpty();
      await expect(page.getByTestId('country-stats')).toBeVisible();
      for (const k of ['ruler', 'capital', 'polity', 'population', 'language'])
        await expect(page.getByTestId(`country-stat-${k}`)).not.toBeEmpty();
      await expect(page.getByTestId('lane-periods')).toBeAttached();
      await expect(page.getByTestId('top-events')).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
}

for (const locale of ['en', 'ar'] as const) {
  test(`Egypt at 640 CE (${locale}): header, stats, ruling fill, filtered panels`, async ({
    page,
  }) => {
    await page.goto(`/${locale}/country/egy?t=640`);
    await ready(page);
    await expect(page.getByTestId('country-name')).toHaveText(locale === 'en' ? 'Egypt' : 'مصر');
    await expect(page.getByTestId('country-name-other')).toHaveText(
      locale === 'en' ? 'مصر' : 'Egypt',
    );
    await expect(page.getByTestId('back-to-world')).toHaveAttribute('href', `/${locale}?t=640`);
    // The ruling polity, from the country's periods, is filled in gold on the map.
    const ruling = await page.getByTestId('world-map').getAttribute('data-ruling');
    expect(ruling).toBeTruthy();
    await expect(page.getByTestId('world-map').locator('[data-paint]')).toHaveAttribute(
      'data-paint',
      'country',
    );
    await expect(page.getByTestId('country-stat-population')).toContainText(
      locale === 'en' ? 'million' : 'مليون',
    );
    // Panels follow the country: no Medina battles in Egypt's Chronicle or Top events.
    const ids = await page
      .getByTestId('chronicle-event')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-id')));
    expect(ids).not.toContain('battle-of-the-trench');
    const top = await page
      .getByTestId('top-event')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-id')));
    expect(top).not.toContain('battle-of-the-trench');
    await page.waitForTimeout(800);
    await page.screenshot({ path: `docs/screenshots/country-${locale}-egy-640.png` });
  });

  test(`Egypt dynasty band (${locale}): every period, ≤ 3 rows, labels apart, click → start`, async ({
    page,
  }) => {
    await page.goto(`/${locale}/country/egy?t=-1500`);
    await ready(page);
    await page.locator('[data-zone="history"]').click();
    // Every period is a band or counted in a "+N" group, on at most three rows.
    const shown = await page.evaluate(() => {
      const lane = document.querySelector('[data-testid="lane-periods"]')!;
      const bands = lane.querySelectorAll('[data-period]').length;
      // "+N" bands and 24px-target groups (lib/time/hitGroups.ts) count what they stand for.
      const grouped = [
        ...lane.querySelectorAll<HTMLElement>('[data-period-more], [data-lane-group]'),
      ].reduce((n, el) => n + Number(el.dataset.periodMore ?? el.dataset.laneGroup), 0);
      const rows = [...lane.querySelectorAll<HTMLElement>('button[data-row]')].map((el) =>
        Number(el.dataset.row),
      );
      return { total: bands + grouped, maxRow: Math.max(...rows) };
    });
    expect(shown.total).toBe(EGY_PERIODS);
    expect(shown.maxRow).toBeLessThan(3);
    expect(await expectPeriodLabelsApart(page)).toBeGreaterThan(0);
    for (let i = 0; i < 3; i++) {
      await page
        .getByRole('button', { name: locale === 'en' ? 'Zoom in' : 'تكبير', exact: true })
        .click();
      await expectPeriodLabelsApart(page);
    }
    // The dynasty lane's own bands (the civilizations lane has [data-period] bands too).
    const band = page.getByTestId('lane-periods').locator('[data-period]').first();
    const id = (await band.getAttribute('data-period'))!;
    const start = id.match(/-(\d+)(bce)?$/)!;
    const year = start[2] ? -Number(start[1]) : Number(start[1]);
    await band.click();
    await expect(page).toHaveURL(new RegExp(`[?&]t=${year}(&|$)`));
    await page.screenshot({ path: `docs/screenshots/country-${locale}-egy-band.png` });
  });
}

test('Back to world keeps the moment and focus', async ({ page }) => {
  await page.goto('/en/country/irq?t=800&focus=islam');
  await ready(page);
  await page.getByTestId('back-to-world').click();
  await expect(page).toHaveURL(/\/en\?t=800&focus=islam$/);
});
