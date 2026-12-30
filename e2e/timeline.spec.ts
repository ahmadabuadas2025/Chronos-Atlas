import { expect, test, type Page } from '@playwright/test';
import { openAllLanes } from './lanes';

// The markers and rulers lanes are closed by default (lib/timeline/lanes.ts): open them all.
test.beforeEach(({ context, baseURL }) => openAllLanes(context, baseURL));

/** React has attached the timeline's handlers (pressing earlier does nothing). */
async function hydrated(page: Page) {
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-hydrated', 'true', {
    timeout: 30_000,
  });
}

const zones = ['all', 'deep', 'history'] as const;
const locales = ['en', 'ar'] as const;

/** Rendered boxes of the axis labels; asserts none overlap and all sit inside the axis. */
async function expectNoLabelOverlap(page: Page) {
  const { boxes, axis } = await page.evaluate(() => {
    const axisEl = document.querySelector('[data-testid="axis"]')!;
    const a = axisEl.getBoundingClientRect();
    const b = [...axisEl.querySelectorAll('[data-tick]')].map((el) => {
      const r = el.getBoundingClientRect();
      return { l: r.left, r: r.right, text: el.textContent };
    });
    return { boxes: b, axis: { l: a.left, r: a.right } };
  });
  expect(boxes.length).toBeGreaterThanOrEqual(3);
  boxes.sort((x, y) => x.l - y.l);
  // Edge labels keep clear of the track's ends (EDGE_PAD 12 px; 8 px leaves room for the
  // difference between canvas measuring and the rendered text).
  for (const b of boxes) {
    expect(b.l, b.text ?? '').toBeGreaterThanOrEqual(axis.l + 8);
    expect(b.r, b.text ?? '').toBeLessThanOrEqual(axis.r - 8);
  }
  for (let i = 1; i < boxes.length; i++) {
    expect(boxes[i]!.l, `${boxes[i - 1]!.text} / ${boxes[i]!.text}`).toBeGreaterThan(
      boxes[i - 1]!.r,
    );
  }
}

for (const locale of locales) {
  test.describe(`timeline (${locale})`, () => {
    test.use({ viewport: { width: 1440, height: 900 } });

    for (const zone of zones) {
      test(`zone "${zone}": screenshot, labels never overlap`, async ({ page }) => {
        await page.goto(`/${locale}?t=632`);
        await hydrated(page);
        await page.locator(`[data-zone="${zone}"]`).click();
        await expect(page.locator(`[data-zone="${zone}"]`)).toHaveAttribute('aria-pressed', 'true');
        await page.evaluate(() => document.fonts.ready);
        await expectNoLabelOverlap(page);
        await page
          .getByTestId('timeline')
          .screenshot({ path: `docs/screenshots/timeline-${locale}-${zone}.png` });
      });
    }

    test('labels never overlap at narrow widths or when zoomed in', async ({ page }) => {
      for (const width of [375, 900, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(`/${locale}?t=1453`);
        await hydrated(page);
        await page.evaluate(() => document.fonts.ready);
        await expectNoLabelOverlap(page);
        for (let i = 0; i < 4; i++) {
          await page
            .getByRole('button', { name: locale === 'en' ? 'Zoom in' : 'تكبير', exact: true })
            .click();
          await expectNoLabelOverlap(page);
        }
      }
    });
  });
}

test.describe('timeline keyboard and direction', () => {
  test('arrow towards the present moves later; Home/End jump to the ends (EN)', async ({
    page,
  }) => {
    await page.goto('/en?t=632');
    await hydrated(page);
    const handle = page.getByRole('slider');
    await handle.focus();
    await page.keyboard.press('ArrowRight');
    await expect(handle).toHaveAttribute('aria-valuetext', '635 CE');
    await page.keyboard.press('ArrowLeft');
    await expect(handle).toHaveAttribute('aria-valuetext', '630 CE');
    await page.keyboard.press('PageUp');
    await expect(handle).toHaveAttribute('aria-valuetext', '680 CE');
    await page.keyboard.press('Home');
    await expect(handle).toHaveAttribute('aria-valuetext', '13.82 billion years ago');
    await expect(page).toHaveURL(/t=-13\.82Ga/);
    await page.keyboard.press('End');
    await expect(handle).toHaveAttribute('aria-valuetext', '2026 CE');
  });

  test('in Arabic the present is on the left and ArrowLeft moves later', async ({ page }) => {
    await page.goto('/ar?t=632&focus=islam');
    await hydrated(page);
    const handle = page.getByRole('slider');
    await handle.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(handle).toHaveAttribute('aria-valuetext', '٦٣٥ م / ١٣–١٤ هـ');

    await page.keyboard.press('End');
    const present = (await handle.boundingBox())!.x;
    await page.keyboard.press('Home');
    const past = (await handle.boundingBox())!.x;
    expect(present).toBeLessThan(past);
  });

  test('in English the present is on the right', async ({ page }) => {
    await page.goto('/en');
    await hydrated(page);
    const handle = page.getByRole('slider');
    await handle.focus();
    await page.keyboard.press('End');
    const present = (await handle.boundingBox())!.x;
    await page.keyboard.press('Home');
    const past = (await handle.boundingBox())!.x;
    expect(present).toBeGreaterThan(past);
  });

  test('crossing the 5000 BCE seam by keyboard', async ({ page }) => {
    await page.goto('/en?t=-5000');
    await hydrated(page);
    const handle = page.getByRole('slider');
    await handle.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(handle).toHaveAttribute('aria-valuetext', '7,100 years ago');
    await page.keyboard.press('ArrowRight');
    await expect(handle).toHaveAttribute('aria-valuetext', '5000 BCE');
  });
});

test('a deep-time marker tooltip shows the central value, range and source', async ({ page }) => {
  await page.goto('/en');
  await hydrated(page);
  await page.locator('[data-zone="deep"]').click();
  // Markers closer than 24px share a group button (WCAG 2.5.8); choosing it zooms in.
  const marker = page.getByTestId('marker-first-life');
  const group = page.locator('[data-testid="marker-cluster"][title*="Earliest evidence of life"]');
  for (let i = 0; i < 6 && !(await marker.count()); i++) {
    await group.first().click();
    await expect(page).toHaveURL(/\/en$/); // zooming in never moves time
  }
  await marker.hover();
  const tip = page.getByTestId('marker-tooltip');
  await expect(tip).toContainText('3.7 billion years ago');
  await expect(tip).toContainText('Range: 4.1 billion years ago – 3.48 billion years ago');
  await expect(tip.getByRole('link').first()).toHaveAttribute(
    'href',
    'https://doi.org/10.1038/nature19355',
  );
});

for (const locale of locales) {
  test(`the Great Oxidation Event is a band; ranges stay inside the track (${locale})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/${locale}`);
    await hydrated(page);
    // Fully zoomed out the Big Bang range (13.807 bn) sits at the very start of the track.
    const inside = async () =>
      page.evaluate(() => {
        const axis = document.querySelector('[data-testid="axis"]')!.getBoundingClientRect();
        return [
          ...document.querySelectorAll('[data-testid^="range-"], [data-testid^="band-"]'),
        ].map((el) => {
          const r = el.getBoundingClientRect();
          return {
            id: el.getAttribute('data-testid'),
            ok: r.left >= axis.left - 0.5 && r.right <= axis.right + 0.5,
          };
        });
      });
    for (const r of await inside()) expect(r.ok, r.id ?? '').toBe(true);
    await page.locator('[data-zone="deep"]').click();
    for (const r of await inside()) expect(r.ok, r.id ?? '').toBe(true);

    const band = page.getByTestId('band-great-oxidation');
    await expect(band).toBeVisible();
    expect((await band.boundingBox())!.width).toBeGreaterThan(4);
    // Jump to the event and zoom in around it; the band widens with the zoom.
    const narrow = (await band.boundingBox())!.width;
    await page.getByTestId('marker-great-oxidation').click();
    const zoomIn = page.getByRole('button', {
      name: locale === 'en' ? 'Zoom in' : 'تكبير',
      exact: true,
    });
    for (let i = 0; i < 4; i++) await zoomIn.click();
    expect((await band.boundingBox())!.width).toBeGreaterThan(narrow * 4);
    for (const r of await inside()) expect(r.ok, r.id ?? '').toBe(true);
    await page.mouse.move(0, 0);
    const timeline = page
      .locator('section')
      .filter({ has: page.getByTestId('axis') })
      .last();
    await timeline.scrollIntoViewIfNeeded();
    await timeline.screenshot({ path: `docs/screenshots/timeline-${locale}-goe-band.png` });

    await page.getByTestId('marker-great-oxidation').hover();
    const tip = page.getByTestId('marker-tooltip');
    if (locale === 'en') {
      await expect(tip).toContainText('2.43 billion years ago – 2.22 billion years ago');
      await expect(tip).toContainText('End range: 2.32 billion years ago – 2.22 billion years ago');
    } else {
      await expect(tip).toContainText('نطاق النهاية');
    }
    await expect(tip.getByRole('link').first()).toHaveAttribute(
      'href',
      'https://doi.org/10.1038/s41586-021-03393-7',
    );
    await page.screenshot({ path: `docs/screenshots/timeline-${locale}-goe-tooltip.png` });
  });
}
