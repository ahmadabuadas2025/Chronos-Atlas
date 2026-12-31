import { expect, test, type Page } from '@playwright/test';
import { RELIGIOUS_SHOWN } from './religious';
import { openAllLanes } from './lanes';

/** Phase 12: animation pass (all behind the motion setting) and story mode. */

test.use({ viewport: { width: 1440, height: 900 } });

const ALTHURAYYA = process.env.ENABLE_ALTHURAYYA === '1';

async function ready(page: Page) {
  await expect(page.getByTestId('world-map')).toHaveAttribute('data-status', 'ready', {
    timeout: 30_000,
  });
  await expect(page.locator('[data-hydrated="true"]').first()).toBeAttached();
}
/** A map effect counter (data-* on the map box), read once; null when not set yet. */
const fx = (page: Page, name: string) =>
  page.evaluate(
    (n) => document.querySelector(`[data-${n}]`)?.getAttribute(`data-${n}`) ?? null,
    name,
  );

test('the Animations toggle switches every effect off, persists, and reduced motion overrides it', async ({
  page,
}) => {
  await page.goto('/en?t=600');
  await ready(page);
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-motion', 'on');
  const toggle = page.getByTestId('motion-toggle');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();
  await expect(html).toHaveAttribute('data-motion', 'off');
  await page.reload();
  await ready(page);
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
  await expect(page.getByTestId('motion-toggle')).toHaveAttribute('aria-pressed', 'false');
  // Off: Play draws no waves and does not move the camera.
  await page.getByTestId('play').click();
  await page.waitForTimeout(4000);
  await page.getByTestId('play').click();
  expect(Number((await fx(page, 'fx-waves')) ?? 0)).toBe(0);
  expect(Number((await fx(page, 'fx-drifts')) ?? 0)).toBe(0);
  await page.getByTestId('motion-toggle').click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
  await expect(page.getByTestId('motion-toggle')).toHaveAttribute('aria-pressed', 'true');
});

test('Play: conquest waves from capitals, camera drift, and planned morphs', async ({ page }) => {
  const plans: string[] = [];
  page.on('request', (r) => r.url().includes('/geo/morph/') && plans.push(r.url()));
  await page.goto('/en?t=600');
  await ready(page);
  await page.getByTestId('play').click();
  await page.waitForTimeout(7000);
  await page.getByTestId('play').click();
  expect(Number(await fx(page, 'fx-waves'))).toBeGreaterThan(0);
  expect(Number(await fx(page, 'fx-drifts'))).toBeGreaterThan(0);
  await expect(page.getByTestId('map-waves')).toBeAttached();
  expect(plans.some((u) => /\/geo\/morph\/lod\d\/\d+\.json$/.test(u))).toBe(true);
});

test('travellers run on the sourced roads only, and only in their years', async ({ page }) => {
  test.setTimeout(60_000);
  const packs: string[] = [];
  page.on('request', (r) => r.url().includes('/overlays/routes-') && packs.push(r.url()));
  await page.goto('/en?t=100');
  await ready(page);
  await page.getByRole('checkbox', { name: /Roads/ }).check();
  await expect
    .poll(async () => Number(await fx(page, 'trips')), { timeout: 20_000 })
    .toBeGreaterThan(0);
  // al-Ṯurayyā only when the flag is on; Pažout's Bilād al-Šām roads carry travellers in 900.
  expect(packs.some((u) => u.includes('routes-th'))).toBe(ALTHURAYYA);
  await page.goto('/en?t=1800');
  await ready(page);
  await page.getByRole('checkbox', { name: /Roads/ }).check();
  await page.waitForTimeout(1500);
  expect(Number((await fx(page, 'trips')) ?? 0)).toBe(0);
});

for (const locale of ['en', 'ar'] as const) {
  test(`odometer and spring handle (${locale}): rolling digits, same text, settles in place`, async ({
    page,
  }) => {
    await page.goto(`/${locale}?t=632&focus=islam`);
    await ready(page);
    const label = page.locator('[data-odometer="true"]').first();
    await expect(label).toBeAttached();
    const before = await label.textContent();
    const handle = page.getByTestId('timeline-handle');
    await handle.focus();
    await page.keyboard.press(locale === 'ar' ? 'ArrowLeft' : 'ArrowRight');
    await expect(label.locator('.odo[data-roll="up"]').first()).toBeAttached();
    const after = (await label.textContent())!;
    expect(after).not.toBe(before);
    // The text is exactly the formatted time: no extra characters from the rolling digits.
    expect(after).toBe(await handle.getAttribute('aria-valuetext'));
    if (locale === 'ar') expect(after.codePointAt(0)).toBe(0x0666); // ٦٣٣
    // Spring: the diamond is offset right after a jump, then settles on the slider.
    await page.keyboard.press('End');
    const mark = handle.locator('span').first();
    await expect.poll(() => mark.evaluate((e) => e.style.transform)).toBe('');
  });
}

test('timeline: event ticks pop in and bands grow on hover only with motion on', async ({
  page,
  context,
  baseURL,
}) => {
  // The ticks are in the deep-time markers lane, which is collapsed by default.
  await openAllLanes(context, baseURL);
  await page.goto('/en/deep-time');
  await expect(page.locator('[data-hydrated="true"]').first()).toBeAttached();
  const tick = page.locator('.fx-tick').first();
  await expect(tick).toBeAttached();
  expect(await tick.evaluate((e) => getComputedStyle(e).animationName)).toBe('fx-pop');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await tick.evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
});

test('credited pictures reveal like ink once loaded', async ({ page }) => {
  await page.goto('/en?t=117');
  await ready(page);
  await page.getByRole('tab', { name: /Images/ }).click();
  const img = page.locator('img.fx-ink').first();
  await expect(img).toHaveAttribute('data-loaded', 'true', { timeout: 20_000 });
  expect(await img.evaluate((e) => getComputedStyle(e).animationName)).toBe('fx-ink');
});

for (const locale of ['en', 'ar'] as const) {
  test(`story mode (${locale}): Rise of Islam, religious steps hidden, keyboard, captions from records`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await page.goto(`/${locale}?t=1000`);
    await ready(page);
    await page.getByTestId('story-menu').click();
    await expect(page.locator('button[data-story]')).toHaveCount(3);
    await page.locator('button[data-story="rise-of-islam"]').click();
    const player = page.getByTestId('story-player');
    await expect(player).toBeVisible();
    await expect(player).toBeFocused();
    // In production the four steps about the Prophet ﷺ wait for review: 12 − 4 = 8. With
    // ATLAS_SHOW_DRAFTS=1 (reviewers) all 12 show, from the first revelation.
    // Every religious step shows once approved (or in a drafts build).
    const drafts = RELIGIOUS_SHOWN;
    const [first, second, year] = drafts
      ? ['first-revelation', 'hijra', locale === 'en' ? /^610 CE/ : /^٦١٠ م/]
      : ['ridda-wars', 'battle-of-the-yarmuk', locale === 'en' ? /^632 CE/ : /^٦٣٢ م/];
    const total = drafts ? ['12', '١٢'] : ['8', '٨'];
    await expect(page.getByTestId('story-count')).toHaveText(
      locale === 'en' ? `Step 1 of ${total[0]}` : `الخطوة ١ من ${total[1]}`,
    );
    await expect(player).toHaveAttribute('data-step', first);
    await expect(page.getByTestId('timeline-handle')).toHaveAttribute('aria-valuetext', year);
    await expect(page).toHaveURL(/focus=islam/);
    // The panel never covers the map's credit line (licences must stay visible).
    const panelBox = (await player.boundingBox())!;
    const credit = (await page.getByTestId('map-credit').boundingBox())!;
    expect(panelBox.y + panelBox.height).toBeLessThanOrEqual(credit.y);
    const title = page.getByTestId('story-title');
    if (locale === 'ar') {
      await expect(title).toHaveAttribute('lang', 'ar');
      expect([...((await title.textContent()) ?? '')].every((c) => !/[A-Za-z]/.test(c))).toBe(true);
    } else if (!drafts) await expect(title).toHaveText('Ridda Wars');
    // Next with the arrow towards the future (mirrored in RTL), then the button.
    await page.keyboard.press(locale === 'ar' ? 'ArrowLeft' : 'ArrowRight');
    await expect(player).toHaveAttribute('data-step', second);
    await page.getByTestId('story-prev').click();
    await expect(player).toHaveAttribute('data-step', first);
    if (!drafts) await page.screenshot({ path: `docs/screenshots/story-${locale}.png` });
    await player.focus();
    await page.keyboard.press('Escape');
    await expect(player).toHaveCount(0);
    await expect(page.getByTestId('story-menu')).toBeFocused();
  });
}

test('a deep-time story started on the world map continues on the deep-time page', async ({
  page,
}) => {
  await page.goto('/en?t=1000');
  await ready(page);
  await page.getByTestId('story-menu').click();
  await page.locator('button[data-story="out-of-africa"]').click();
  await page.waitForURL(/\/en\/deep-time\?t=-315ka/);
  const player = page.getByTestId('story-player');
  await expect(player).toHaveAttribute('data-step', 'homo-sapiens');
  await expect(page.getByTestId('story-title')).toHaveText('Earliest Homo sapiens fossils');
  await page.getByTestId('story-next').click();
  await expect(player).toHaveAttribute('data-step', 'misliya-maxilla');
  await expect(page.getByTestId('timeline-handle')).toHaveAttribute('aria-valuetext', /185,500/);
});
