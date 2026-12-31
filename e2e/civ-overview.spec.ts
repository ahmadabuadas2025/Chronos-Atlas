import { expect, test, type Page } from '@playwright/test';

/**
 * Civilizations overview lane (data/civilizations_overview.json + early cultures): six continent
 * rows, each collapsible (cookie chronos-civ-rows), two band rows each, no overlapping text at
 * any width in EN and AR, the map ↔ timeline link and the Chronicle's civilization view.
 */

const CONTINENTS = ['asia', 'west-asia', 'africa', 'europe', 'americas', 'oceania'];

async function hydrated(page: Page) {
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-hydrated', 'true', {
    timeout: 30_000,
  });
}

/** Lane names, continent names and band labels never overlap; nothing leaves the page. */
async function expectNoOverlap(page: Page) {
  const r = await page.evaluate(() => {
    const root = document.querySelector('[data-testid="timeline"]')!;
    const boxes = [
      ...root.querySelectorAll<HTMLElement>(
        '[data-lane-toggle] span, [data-civ-toggle] span:last-child, [data-lane-label]',
      ),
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
    // The timeline itself stays inside the viewport (the page header has its own check).
    const lane = document.querySelector('[data-testid="lane-civilizations"]');
    const wide = lane ? lane.getBoundingClientRect().right - window.innerWidth : 0;
    return { out, wide };
  });
  expect(r.out).toEqual([]);
  expect(r.wide).toBeLessThanOrEqual(1);
}

for (const locale of ['en', 'ar'] as const) {
  test(`civilizations overview (${locale}): six rows, collapse, no overlap 375–1920 px`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(`/${locale}?t=117`);
    await hydrated(page);
    const lane = page.getByTestId('lane-civilizations');
    for (const c of CONTINENTS) await expect(lane.locator(`[data-civ-row="${c}"]`)).toHaveCount(1);
    // At most two band rows per continent.
    const rows = await lane
      .locator('button[data-row]')
      .evaluateAll((els) => els.map((e) => Number(e.getAttribute('data-row'))));
    expect(Math.max(...rows)).toBeLessThanOrEqual(1);
    // Every continent row has something at this zoom (a band, a group or a "+N"); Rome is
    // its own band at 117 CE.
    for (const c of CONTINENTS)
      expect(await lane.locator(`[data-civ-row="${c}"] button`).count()).toBeGreaterThan(0);
    await expect(lane.locator('[data-civ-row="europe"] [data-period="rome"]')).toHaveCount(1);

    // One continent collapses and stays collapsed after a reload (server HTML).
    await page.locator('[data-civ-toggle="oceania"]').click();
    await expect(page.locator('[data-civ-collapsed="oceania"]')).toHaveCount(1);
    await page.reload();
    await hydrated(page);
    await expect(page.locator('[data-civ-collapsed="oceania"]')).toHaveCount(1);
    await expect(page.locator('[data-civ-toggle="oceania"]')).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await page.locator('[data-civ-toggle="oceania"]').click();

    // The whole lane collapses.
    await page.locator('[data-lane-toggle="civilizations"]').click();
    await expect(page.locator('[data-lane-collapsed="civilizations"]')).toHaveCount(1);
    await page.locator('[data-lane-toggle="civilizations"]').click();
    await expect(page.locator('[data-civ-row]')).toHaveCount(6);

    for (const width of [375, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.waitForTimeout(300);
      await expectNoOverlap(page);
    }
  });
}

test('deep time shows only what exists there (Aboriginal Australians)', async ({ page }) => {
  await page.goto('/en?t=-40ka');
  await hydrated(page);
  await page.locator('[data-zone="deep"]').click();
  const bands = page.locator('[data-testid="lane-civilizations"] button[data-period]');
  await expect(
    page.locator('[data-civ-row="oceania"] [data-period="aboriginal-australians"]'),
  ).toHaveCount(1);
  const ids = await bands.evaluateAll((els) => els.map((e) => e.getAttribute('data-period')));
  expect(ids).toContain('aboriginal-australians');
});

test('band → linked polities outlined and the camera fitted; map polity → band lit', async ({
  page,
}) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/en?t=117');
  await hydrated(page);
  await page.locator('[data-civ-row="europe"] [data-period="rome"]').click();
  // The controller's box carries what it outlined and fitted.
  const rome = 'roman-kingdom roman-republic roman-empire';
  await expect(page.locator(`[data-outlined="${rome}"]`)).toHaveCount(1, { timeout: 90_000 });
  await expect(page.locator(`[data-fit-polities="${rome}"]`)).toHaveCount(1, { timeout: 60_000 });
  await expect(page.locator('[data-period="rome"]')).toHaveAttribute('data-highlight', '');

  // The Chronicle's civilization view: summary, period, states, sources with quotes.
  const card = page.getByTestId('selection-card');
  await expect(card).toHaveAttribute('data-kind', 'civilization');
  const details = page.getByTestId('civ-details');
  await expect(details).toHaveAttribute('data-civ', 'rome');
  // Its states in order of their start.
  const states = await page
    .getByTestId('civ-states')
    .locator('[data-polity]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-polity')));
  expect(states).toEqual(['roman-kingdom', 'roman-republic', 'roman-empire']);
  await expect(page.getByTestId('civ-sources')).toContainText(
    'the regal period, which began in 753 bc',
  );

  // A polity chosen on the map lights its overview band (central Iran at 632 CE: Sasanian).
  await page.goto('/en?t=632');
  await hydrated(page);
  await expect(page.getByTestId('world-map')).toHaveAttribute('data-status', 'ready', {
    timeout: 60_000,
  });
  await page.waitForFunction(() => '__atlasProject' in window, null, { timeout: 30_000 });
  const pt = await page.evaluate(() =>
    (
      window as unknown as {
        __atlasProject: (lon: number, lat: number) => { x: number; y: number };
      }
    ).__atlasProject(56, 32.5),
  );
  // Hovering (the live map may take a moment to answer the first moves).
  let dx = 0;
  await expect(async () => {
    dx = dx === 0 ? 1 : 0;
    await page.mouse.move(pt.x + dx, pt.y);
    await expect(page.locator('[data-period="sasanian"]')).toHaveAttribute('data-highlight', '', {
      timeout: 1000,
    });
  }).toPass({ timeout: 30_000 });
  await page.mouse.click(pt.x, pt.y);
  await expect(page).toHaveURL(/[?&]p=sasanian-empire(&|$)/);
  await page.mouse.move(5, 5);
  await expect(page.locator('[data-period="sasanian"]')).toHaveAttribute('data-highlight', '');
  await expect(page.locator('[data-period="rome"]')).not.toHaveAttribute('data-highlight', '');
});

test('phone: continents toggle from the Lanes menu', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/en?t=1500');
  await hydrated(page);
  await page.getByTestId('lanes-menu').click();
  await page.locator('[data-civ-chip="africa"]').click();
  await expect(page.locator('[data-civ-collapsed="africa"]')).toHaveCount(1);
  await expectNoOverlap(page);
});

/** docs/screenshots/civ-overview-<year>-<locale>.png */
for (const locale of ['en', 'ar'] as const)
  for (const t of [-1500, 117, 930, 1500, 1900])
    test(`screenshot civ-overview ${t} ${locale}`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 1100 });
      await page.goto(`/${locale}?t=${t}`);
      await hydrated(page);
      const tl = page.getByTestId('timeline');
      await tl.scrollIntoViewIfNeeded();
      await page.waitForTimeout(600);
      await expectNoOverlap(page);
      await tl.screenshot({
        path: `docs/screenshots/civ-overview-${t < 0 ? `${-t}bce` : t}-${locale}.png`,
      });
    });
