import { expect, test, type Page } from '@playwright/test';
import { published } from './religious';

test.use({ viewport: { width: 1440, height: 900 } });

const drafts = published('era_bands', 'prophetic-era');

async function ready(page: Page) {
  await expect(page.getByTestId('world-map')).toHaveAttribute('data-status', 'ready', {
    timeout: 60_000,
  });
  await expect(page.locator('.map-label').first()).toBeVisible();
  await page.waitForTimeout(400);
}

const places = (page: Page) =>
  page
    .getByTestId('focus-places')
    .locator('[data-place]')
    .evaluateAll((els) => els.map((e) => [e.getAttribute('data-place'), e.textContent]));

/** Bands in the Islamic era lane: [id or null for "+N", row, left, right] (CSS px). */
const bands = (page: Page) =>
  page
    .getByTestId('lane-islamic-eras')
    .locator('button[data-row]')
    .evaluateAll((els) =>
      // A group of narrow bands (24px targets) stands for each of its members.
      els.flatMap((e) => {
        const r = e.getBoundingClientRect();
        const ids = e.getAttribute('data-members')?.split(' ') ?? [e.getAttribute('data-period')];
        return ids.map((id) => [id, Number(e.getAttribute('data-row')), r.left, r.right]);
      }),
    );

for (const locale of ['en', 'ar'] as const) {
  test(`Islamic focus (${locale}) at 632: Hijri range, era lane, Muslim rule, marked places`, async ({
    page,
  }) => {
    await page.goto(`/${locale}?t=632&focus=islam`);
    await ready(page);

    // CE first, then every Hijri year the CE year overlaps.
    await expect(page.getByRole('slider')).toHaveAttribute(
      'aria-valuetext',
      locale === 'en' ? '632 CE · 10–11 AH' : '٦٣٢ م / ١٠–١١ هـ',
    );

    // Era lane: sourced bands on parallel rows (≤ 4), the Prophetic era only once reviewed.
    const lane = page.getByTestId('lane-islamic-eras');
    await expect(lane).toBeVisible();
    const b = await bands(page);
    const ids = b.map((x) => x[0]);
    expect(ids).toContain('rashidun');
    expect(ids).toContain('umayyad');
    expect(ids.includes('prophetic-era')).toBe(drafts);
    expect(Math.max(...b.map((x) => x[1] as number))).toBeLessThan(4);

    // Map: Islamic focus on, places that exist in 632 under their names then.
    await expect(page.getByTestId('world-map')).toHaveAttribute('data-islam', 'true');
    await expect(page.getByTestId('world-map').locator('[data-paint]')).toHaveAttribute(
      'data-paint',
      'islam',
    );
    const p = Object.fromEntries(await places(page));
    expect(Object.keys(p).sort()).toEqual(
      ['cordoba', 'damascus', 'istanbul', 'jerusalem', 'mecca', 'medina'].sort(),
    );
    expect(p.istanbul).toBe(locale === 'en' ? 'Constantinople' : 'القسطنطينية');
    expect(p.medina).toBe(locale === 'en' ? 'Medina' : 'المدينة المنورة');
    // Their labels are drawn on the map, above polity names.
    await expect(page.locator('.map-label[data-place="mecca"]')).toBeVisible();
    // Mecca's tooltip gives its start as a century, not the placement year 501.
    const lb = (await page.locator('.map-label[data-place="mecca"]').boundingBox())!;
    const tip = page.locator('[data-testid="map-tooltip"][data-place="mecca"]');
    // The dot sits just under its label; scan down until the tooltip opens.
    for (let dy = 0; dy <= 24 && !(await tip.isVisible()); dy += 3) {
      await page.mouse.move(lb.x + lb.width / 2, lb.y + lb.height + dy);
      await page.waitForTimeout(80);
    }
    await expect(tip).toBeVisible();
    const tipText = (await tip.textContent()) ?? '';
    expect(tipText).not.toMatch(/501/);
    if (locale === 'en') expect(tipText).toContain('6th century');
    else expect(tipText).not.toMatch(/[٠-٩]{3}/); // no year in digits
    await page.mouse.move(5, 5);

    await page.screenshot({ path: `docs/screenshots/islamic-${locale}.png` });
  });
}

test('Islamic focus at 1500: Istanbul, Cairo, Baghdad, Córdoba; Ottoman and Mamluk bands', async ({
  page,
}) => {
  await page.goto('/en?t=1500&focus=islam');
  await ready(page);
  const p = Object.fromEntries(await places(page));
  expect(p.istanbul).toBe('Istanbul');
  expect(p.cordoba).toBe('Córdoba');
  expect(Object.keys(p)).toEqual(expect.arrayContaining(['baghdad', 'cairo']));
  const ids = (await bands(page)).map((x) => x[0]);
  expect(ids).toEqual(expect.arrayContaining(['ottoman', 'mamluk', 'safavid', 'mughal']));
  // Labels on one row never overlap.
  const labels = await page
    .getByTestId('lane-islamic-eras')
    .locator('[data-lane-label]')
    .evaluateAll((els) =>
      els.map((e) => {
        const r = e.getBoundingClientRect();
        return [Number(e.getAttribute('data-row')), r.left, r.right] as const;
      }),
    );
  for (const a of labels)
    for (const c of labels)
      if (a !== c && a[0] === c[0]) expect(a[2] <= c[1] + 0.5 || c[2] <= a[1] + 0.5).toBe(true);
  await page.screenshot({ path: 'docs/screenshots/islamic-1500-en.png' });
});

test('before the Hijra the label says so; leaving the focus removes the lane and places', async ({
  page,
}) => {
  await page.goto('/ar?t=600&focus=islam');
  await ready(page);
  await expect(page.getByRole('slider')).toHaveAttribute('aria-valuetext', '٦٠٠ م / قبل الهجرة');

  await page.goto('/en?t=632');
  await ready(page);
  await expect(page.getByTestId('lane-islamic-eras')).toHaveCount(0);
  await expect(page.getByTestId('world-map')).not.toHaveAttribute('data-islam', 'true');
  await expect(page.getByTestId('focus-places')).toHaveCount(0);
  // The world map's own paint (each polity at 70%), not the country view's 30% for others.
  await expect(page.getByTestId('world-map').locator('[data-paint]')).toHaveAttribute(
    'data-paint',
    'default',
  );
});

test('Islamic focus keeps the top events window full where Islamic history is thin', async ({
  page,
}) => {
  await page.goto('/en?t=117&focus=islam');
  await ready(page);
  await expect(page.getByTestId('top-event').first()).toBeVisible({ timeout: 30_000 });
});

test('the Ayyubid band ends in 1260 and its tooltip names the Hama branch to 1341', async ({
  page,
}) => {
  await page.goto('/en?t=1250&focus=islam');
  await expect(page.locator('[data-hydrated="true"]').first()).toBeAttached();
  // Zoom in around 1250 so the band is wide enough to read.
  const zoomIn = page.getByRole('button', { name: 'Zoom in', exact: true });
  for (let i = 0; i < 3; i++) await zoomIn.click();
  const band = page.getByTestId('lane-islamic-eras').locator('[data-period="ayyubid"]');
  await expect(band).toHaveAttribute('data-note', '');
  const label = (await band.getAttribute('aria-label')) ?? '';
  expect(label).toContain('1260');
  expect(label).toContain('Hama');
  expect(label).toContain('1341');
  expect(await band.getAttribute('title')).toBe(label);
});
