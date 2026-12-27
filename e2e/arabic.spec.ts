import { expect, test, type Page } from '@playwright/test';

/**
 * Phase 13: Arabic/RTL polish. A screenshot sweep of every page in Arabic at four widths with
 * an overlap test (text boxes never overlap, nothing overflows sideways), Arabic-Indic digits
 * everywhere and the Latin-digits setting, mirrored directional icons, Arabic typography
 * (Reem Kufi only at 20px and up, no vertically clipped Arabic text), and search with Arabic
 * normalization and transliteration.
 */

const PAGES = [
  { name: 'world', url: '/ar?t=632&focus=islam', map: true },
  { name: 'country', url: '/ar/country/egy?t=1250', map: true },
  { name: 'deep-time', url: '/ar/deep-time?t=-66Ma', map: false },
  { name: 'methodology', url: '/ar/methodology', map: false },
  { name: 'styleguide', url: '/ar/styleguide', map: false },
  { name: 'not-found', url: '/ar/no-such-page', map: false },
] as const;
const WIDTHS = [375, 768, 1280, 1920] as const;

async function settle(page: Page, map: boolean) {
  if (map)
    await expect(page.getByTestId('world-map')).toHaveAttribute('data-status', 'ready', {
      timeout: 60_000,
    });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(map ? 900 : 300);
}

/**
 * Layout audit inside the page. Text boxes are the client rects of every visible text node,
 * clipped by their scrolling/clipping ancestors; map labels (collision-placed under the map's
 * own panels) and hidden helpers are left out.
 */
function audit() {
  type Box = { l: number; t: number; r: number; b: number };
  const inter = (a: Box, b: Box): Box => ({
    l: Math.max(a.l, b.l),
    t: Math.max(a.t, b.t),
    r: Math.min(a.r, b.r),
    b: Math.min(a.b, b.b),
  });
  const vw = document.documentElement.clientWidth;
  const clipOf = (el: Element): Box | null => {
    let box: Box = { l: -1e6, t: -1e6, r: 1e6, b: 1e6 };
    // From the text's own element: `truncate` clips its own text.
    for (let a: Element | null = el; a; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') {
        const r = a.getBoundingClientRect();
        box = inter(box, { l: r.left, t: r.top, r: r.right, b: r.bottom });
      }
    }
    return box.r - box.l > 0 && box.b - box.t > 0 ? box : null;
  };
  const skip = (el: Element) =>
    !!el.closest(
      '.map-label,[data-testid="map-tooltip"],.sr-only,[aria-hidden="true"],script,style,noscript,[hidden]',
    );
  const visible = (el: Element) => {
    // Content of a closed <details> keeps layout boxes but is not rendered.
    const d = el.closest('details:not([open])');
    if (d && !el.closest('summary')) return false;
    for (let a: Element | null = el; a; a = a.parentElement) {
      const cs = getComputedStyle(a);
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0)
        return false;
    }
    return true;
  };
  const texts: { box: Box; el: Element; text: string }[] = [];
  const clipped: string[] = [];
  const reemSmall: string[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = (n.nodeValue ?? '').trim();
    const el = n.parentElement;
    if (!text || !el || skip(el) || !visible(el)) continue;
    const clip = clipOf(el);
    if (!clip) continue;
    const cs = getComputedStyle(el);
    const range = document.createRange();
    range.selectNodeContents(n);
    for (const r of range.getClientRects()) {
      if (r.width < 1 || r.height < 1) continue;
      const box = inter({ l: r.left, t: r.top, r: r.right, b: r.bottom }, clip);
      if (box.r - box.l < 1 || box.b - box.t < 1) continue; // scrolled out of view
      texts.push({ box, el, text });
      // Arabic text cut at the top or bottom by a clipping box (vowel marks lost). A box that
      // scrolls is allowed to cut what is scrolled away.
      const arabic = /[؀-ۿ]/.test(text);
      const cutY = (box.t > r.top + 1 || box.b < r.bottom - 1) && box.b - box.t < r.height - 1;
      if (arabic && cutY) {
        const scroller = (() => {
          for (let a: Element | null = el.parentElement; a; a = a.parentElement) {
            const o = getComputedStyle(a).overflowY;
            if (o === 'auto' || o === 'scroll') return true;
          }
          return false;
        })();
        if (!scroller) clipped.push(text.slice(0, 40));
      }
    }
    if (/reem kufi/i.test(cs.fontFamily.split(',')[0] ?? '') && parseFloat(cs.fontSize) < 19.5)
      reemSmall.push(`${text.slice(0, 30)} @ ${cs.fontSize}`);
  }
  const overlaps: string[] = [];
  for (let i = 0; i < texts.length; i++)
    for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i]!;
      const b = texts[j]!;
      if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const o = inter(a.box, b.box);
      // Glyph boxes of neighbouring lines may touch; a real overlap is a few pixels each way.
      if (o.r - o.l > 3 && o.b - o.t > 4)
        overlaps.push(`"${a.text.slice(0, 30)}" × "${b.text.slice(0, 30)}"`);
    }
  return {
    overflowX: document.documentElement.scrollWidth - vw,
    overlaps: [...new Set(overlaps)].slice(0, 10),
    clipped: [...new Set(clipped)].slice(0, 10),
    reemSmall: [...new Set(reemSmall)].slice(0, 10),
  };
}

for (const p of PAGES)
  for (const width of WIDTHS)
    test(`sweep ${p.name} @ ${width}px (ar): no overlaps, no sideways overflow, typography`, async ({
      page,
    }) => {
      test.setTimeout(90_000);
      await page.setViewportSize({ width, height: width < 768 ? 812 : width < 1280 ? 1024 : 900 });
      await page.goto(p.url);
      await settle(page, p.map);
      await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      const r = await page.evaluate(audit);
      await page.screenshot({
        path: `docs/screenshots/ar-sweep/${p.name}-${width}.png`,
        fullPage: p.name === 'methodology',
      });
      expect(r.overflowX, 'horizontal overflow (px)').toBeLessThanOrEqual(0);
      expect(r.overlaps, 'overlapping text').toEqual([]);
      expect(r.clipped, 'Arabic text clipped top or bottom').toEqual([]);
      expect(r.reemSmall, 'Reem Kufi below 20px').toEqual([]);
    });

/** Visible ASCII digits outside English runs and identifiers (licences, versions, ids, URLs). */
async function latinDigits(page: Page) {
  return page.evaluate(() => {
    const IDENT =
      /CC(0| BY[-A-Z]*)( \d(\.\d)?)?|HYDE \d(\.\d)?|WCAG \d(\.\d)?|\b[PQ]\d+\b|\d+\.\d+\.\d+|\b\d\.\d\b|doi:\S+|https?:\/\/\S+|\(123\)/g;
    const out: string[] = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const el = n.parentElement;
      const v = (n.nodeValue ?? '').replace(IDENT, '');
      if (!el || !/[0-9]/.test(v) || el.closest('[lang="en"],script,style,code')) continue;
      const r = el.getBoundingClientRect();
      if (!r.width && !el.closest('.sr-only')) continue;
      if (getComputedStyle(el).visibility === 'hidden') continue; // measuring probes
      out.push(v.trim().slice(0, 60));
    }
    for (const el of document.querySelectorAll('[aria-label],[aria-valuetext],[title]')) {
      if (el.closest('[lang="en"]')) continue;
      for (const a of ['aria-label', 'aria-valuetext', 'title']) {
        const v = (el.getAttribute(a) ?? '').replace(IDENT, '');
        if (/[0-9]/.test(v)) out.push(`@${a}: ${v.slice(0, 60)}`);
      }
    }
    return [...new Set(out)];
  });
}

const DIGITS_PAGES = [
  '/ar?t=117',
  '/ar?t=632&focus=islam',
  '/ar/country/egy?t=1250',
  '/ar/deep-time?t=-66Ma',
  '/ar/methodology',
];

for (const url of DIGITS_PAGES)
  test(`Arabic-Indic digits only (${url})`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(url);
    await settle(page, !url.includes('deep-time') && !url.includes('methodology'));
    expect(await latinDigits(page)).toEqual([]);
  });

const ARABIC_INDIC = /[٠-٩]/;

test('Latin digits setting: switches every number, persists, and switches back', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/ar?t=632');
  await settle(page, true);
  const label = page.getByTestId('chronicle-time');
  const slider = page.getByRole('slider').first();
  expect(await label.textContent()).toMatch(ARABIC_INDIC);
  const toggle = page.getByTestId('digits-toggle');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-digits', 'latn');
  await expect(label).toContainText('632');
  expect(await slider.getAttribute('aria-valuetext')).not.toMatch(ARABIC_INDIC);
  // Updates stay Latin (the time moves one step later: ← is later in RTL).
  await slider.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(label).not.toContainText('632');
  await expect(label).toContainText(/6\d\d/);
  expect(await page.locator('body').innerText()).not.toMatch(ARABIC_INDIC);
  // Persists across a reload: a cookie the server reads (html data-digits from the first byte).
  const cookie = (await page.context().cookies()).find((c) => c.name === 'chronos-digits');
  expect(cookie?.value).toBe('latn');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-digits', 'latn');
  await settle(page, true);
  await expect(label).toContainText(/6\d\d/);
  expect(await label.textContent()).not.toMatch(ARABIC_INDIC);
  // Back to Arabic-Indic (the view reloads at the same moment).
  await page.getByTestId('digits-toggle').click();
  await page.waitForLoadState('load');
  await settle(page, true);
  await expect(page.getByTestId('chronicle-time')).toContainText(/[٠-٩]{3}/);
  await expect(page.getByTestId('digits-toggle')).toHaveAttribute('aria-pressed', 'false');
});

test('the digits setting is offered only in the Arabic UI', async ({ page }) => {
  await page.goto('/en?t=632');
  await expect(page.getByTestId('play')).toBeVisible();
  await expect(page.getByTestId('digits-toggle')).toHaveCount(0);
});

for (const locale of ['en', 'ar'] as const)
  test(`directional icons point the reading way (${locale})`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/${locale}/country/egy?t=632`);
    await settle(page, true);
    // Open a story (Previous/Next) and a figure profile (Back) so their icons are on screen.
    await page.getByTestId('story-menu').click();
    await page.locator('[data-story="rise-of-islam"]').click();
    await expect(page.getByTestId('story-player')).toBeVisible({ timeout: 30_000 });
    const icons = await page.locator('svg[data-directional]').evaluateAll((els) =>
      els.map((e) => ({
        to: e.getAttribute('data-directional'),
        // Tailwind's -scale-x-100 sets the CSS `scale` property (not `transform`).
        flipped:
          new DOMMatrix(getComputedStyle(e).transform).a < 0 ||
          (getComputedStyle(e).scale.split(' ')[0] ?? '1').startsWith('-'),
      })),
    );
    expect(icons.length).toBeGreaterThanOrEqual(4); // back, play, previous, next
    for (const i of icons) expect(i.flipped).toBe(locale === 'ar');
    // "Next" sits after "Previous" in reading order: right of it in English, left in Arabic.
    const prev = (await page.getByTestId('story-prev').boundingBox())!;
    const next = (await page.getByTestId('story-next').boundingBox())!;
    expect(locale === 'ar' ? next.x < prev.x : next.x > prev.x).toBe(true);
  });

async function searchFor(page: Page, q: string) {
  const input = page.locator('#site-search');
  await input.fill('');
  await input.fill(q);
  await expect(page.getByTestId('site-search-results').first()).toBeVisible();
  return page.getByTestId('site-search-results').first().locator('[role="option"]');
}

test('search (ar): hamza, ta marbuta, alef maqsura, tashkil and tatweel do not matter', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/ar?t=632');
  await settle(page, true);
  // "Cairo" written with ha for ta marbuta and no hamza: still Cairo first.
  await expect((await searchFor(page, 'القاهره')).first()).toHaveAttribute(
    'data-hit',
    'wikidata:Q85',
  );
  // Córdoba with full vowel marks and a tatweel.
  await expect((await searchFor(page, 'قُرْطُبَـة')).first()).toHaveAttribute(
    'data-hit',
    'wikidata:Q5818',
  );
  // A Latin transliteration finds the Arabic name.
  await searchFor(page, 'al-Qahira');
  await expect(
    page.getByTestId('site-search-results').first().locator('[data-hit="wikidata:Q85"]'),
  ).toHaveCount(1);
  // Result counts are announced in Arabic-Indic digits.
  expect(await page.getByTestId('site-search-count').first().textContent()).not.toMatch(/[0-9]/);
});

test('search (ar): keyboard pick flies to the place and moves time into its years', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/ar?t=1500');
  await settle(page, true);
  await searchFor(page, 'بغداد');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('site-search-results')).toHaveCount(0);
  // 1500 is inside Baghdad's years as a capital in the data (763–1959): time stays.
  await expect(page).toHaveURL(/t=1500/);
  await expect(page.locator('#site-search')).toHaveValue('');
});

test('search (en): from another page, a person opens on the world map', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/en/country/egy?t=1250');
  await settle(page, true);
  await searchFor(page, 'Hirqal'); // Heraclius, from the Arabic name's skeleton
  await page.getByTestId('site-search-results').first().locator('[data-hit="heraclius"]').click();
  await expect(page).toHaveURL(/\/en\?t=/);
  await expect(page.getByTestId('figure-profile')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('figure-profile')).toContainText('Heraclius');
});
