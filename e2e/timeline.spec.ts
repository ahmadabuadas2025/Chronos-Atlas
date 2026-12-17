import { expect, test, type Page } from '@playwright/test';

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
  for (const b of boxes) {
    expect(b.l, b.text ?? '').toBeGreaterThanOrEqual(axis.l - 0.5);
    expect(b.r, b.text ?? '').toBeLessThanOrEqual(axis.r + 0.5);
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
        await page.evaluate(() => document.fonts.ready);
        await expectNoLabelOverlap(page);
        for (let i = 0; i < 4; i++) {
          await page.getByRole('button', { name: locale === 'en' ? 'Zoom in' : 'تكبير' }).click();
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
    const handle = page.getByRole('slider');
    await handle.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(handle).toHaveAttribute('aria-valuetext', '١٤ هـ / ٦٣٥ م');

    await page.keyboard.press('End');
    const present = (await handle.boundingBox())!.x;
    await page.keyboard.press('Home');
    const past = (await handle.boundingBox())!.x;
    expect(present).toBeLessThan(past);
  });

  test('in English the present is on the right', async ({ page }) => {
    await page.goto('/en');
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
    const handle = page.getByRole('slider');
    await handle.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(handle).toHaveAttribute('aria-valuetext', '7,100 years ago');
    await page.keyboard.press('ArrowRight');
    await expect(handle).toHaveAttribute('aria-valuetext', '5000 BCE');
  });
});

test('dragging updates the store at most once per frame and the URL once at the end', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __replaceCalls: number };
    w.__replaceCalls = 0;
    const original = history.replaceState.bind(history);
    history.replaceState = (...args: Parameters<History['replaceState']>) => {
      w.__replaceCalls++;
      return original(...args);
    };
  });
  await page.goto('/en?t=632');
  await page.locator('[data-zone="history"]').click();
  const plot = page.getByTestId('timeline-plot');
  await plot.scrollIntoViewIfNeeded();
  const box = (await plot.boundingBox())!;
  const y = box.y + 70;

  // Count label changes per animation frame while dragging.
  await page.evaluate(() => {
    const w = window as unknown as { __maxPerFrame: number };
    w.__maxPerFrame = 0;
    let changes = 0;
    const label = document.querySelector('[role="slider"]')!;
    new MutationObserver(() => changes++).observe(label, {
      attributes: true,
      attributeFilter: ['aria-valuetext'],
    });
    const frame = () => {
      w.__maxPerFrame = Math.max(w.__maxPerFrame, changes);
      changes = 0;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  const before = await page.evaluate(
    () => (window as unknown as { __replaceCalls: number }).__replaceCalls,
  );

  await page.mouse.move(box.x + box.width * 0.2, y);
  await page.mouse.down();
  for (let i = 1; i <= 40; i++) await page.mouse.move(box.x + box.width * (0.2 + i * 0.015), y);
  await page.mouse.up();

  const handle = page.getByRole('slider');
  const value = await handle.getAttribute('aria-valuetext');
  expect(value).not.toBe('632 CE');
  await expect(page).not.toHaveURL(/t=632(&|$)/);
  const stats = await page.evaluate(() => {
    const w = window as unknown as { __replaceCalls: number; __maxPerFrame: number };
    return { replace: w.__replaceCalls, maxPerFrame: w.__maxPerFrame };
  });
  expect(stats.maxPerFrame).toBeLessThanOrEqual(1);
  expect(stats.replace - before).toBeLessThanOrEqual(2);
});

test('a deep-time marker tooltip shows the central value, range and source', async ({ page }) => {
  await page.goto('/en');
  await page.locator('[data-zone="deep"]').click();
  await page.getByTestId('marker-first-life').hover();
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
    const zoomIn = page.getByRole('button', { name: locale === 'en' ? 'Zoom in' : 'تكبير' });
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
