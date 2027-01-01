import { expect, test, type Page } from '@playwright/test';

/**
 * The 25 prophets named in the Qur'an on the timeline and the map: three dating tiers
 * (historical, traditional range, order only), the legend, the profile with its sources, and
 * the traditional-location stars. All religious drafts: these run against a build made with
 * ATLAS_SHOW_DRAFTS=1 (see CLAUDE.md); a production build shows none of it.
 */
import { RELIGIOUS_SHOWN } from './religious';

/** Prophets show in a drafts build, and in production once the owner approved them. */
const DRAFTS = RELIGIOUS_SHOWN;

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

// Adam's undated band: the Arabic label keeps آدم (alef with madda, dal, meem) and its
// glyph box (Amiri, marks included) stays inside the lane, at several widths and zooms.
test.describe('Adam band label (ar)', () => {
  test.skip(!DRAFTS, 'prophets lane hidden in this build');
  for (const width of [768, 1280, 1920]) {
    test(`label box inside the lane's top edge @ ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/ar');
      await ready(page);
      const label = page.locator('[data-order-band="first"] [data-lane-label]');
      await expect(label).toHaveCount(1, { timeout: 30_000 });
      const r = await label.evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const box = range.getBoundingClientRect();
        const lane = el.closest('ul')!.getBoundingClientRect();
        return {
          codes: [...(el.textContent ?? '')].map((c) => c.codePointAt(0)!),
          above: lane.top - box.top,
          below: box.bottom - lane.bottom,
        };
      });
      // آدم = U+0622 U+062F U+0645, checked by code point (never by terminal output).
      const adam = [0x622, 0x62f, 0x645];
      const at = r.codes.findIndex((_, i) => adam.every((c, k) => r.codes[i + k] === c));
      expect(at, `code points ${r.codes.map((c) => c.toString(16)).join(' ')}`).toBeGreaterThan(-1);
      expect(r.above, 'px of the label above the lane top').toBeLessThanOrEqual(0);
      expect(r.below, 'px of the label below the lane bottom').toBeLessThanOrEqual(0);
    });
  }
});

test.describe('drafts shown', () => {
  test.describe.configure({ timeout: 90_000 });
  test.skip(!DRAFTS, 'prophets not visible: unapproved drafts and no ATLAS_SHOW_DRAFTS=1');

  for (const locale of ['en', 'ar'] as const) {
    test(`Prophets lane (${locale}): three tiers, labels apart on ≤ 3 rows at every zoom`, async ({
      page,
    }) => {
      await page.goto(`/${locale}?t=-1400`);
      await ready(page);
      const lane = page.getByTestId('lane-prophets');
      await expect(lane.locator('[data-tier="historical"]')).toHaveCount(1, { timeout: 30_000 });
      // Before Ibrahim: Idris, Nuh, Hud, Salih in one dashed, labelled band (Adam opens the lane).
      const band = lane.locator('[data-order-band="before-first"]');
      await expect(band).toHaveAttribute('data-members', 'idris nuh hud salih');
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
    // Zoom in until Idris stands alone (not merged into a group button).
    const idris = page.locator('[data-lane-item="idris"]');
    for (let i = 0; i < 5 && !(await idris.count()); i++)
      await page.getByRole('button', { name: 'Zoom in', exact: true }).first().click();
    await expect(idris).toHaveAttribute('data-tier', 'order');
    await expect(idris).toHaveAttribute('title', /order only.*scripture gives no date/i);
    await idris.click();
    await expect(page.getByTestId('prophet-dating')).toHaveAttribute('data-tier', 'unknown');
    expect(await page.getByRole('slider').getAttribute('aria-valuetext')).toBe(before);
    // Nuh's tooltip carries the hadith of Abu Umamah (ten qurun after Adam).
    await expect(
      page.locator('[data-lane-item="nuh"], [data-lane-group][data-members~="nuh"]').first(),
    ).toBeAttached();
    const nuh = page.locator('[data-lane-item="nuh"]');
    if (await nuh.count())
      await expect(nuh).toHaveAttribute('title', /ten qurūn.*Abū Umāmah|Abū Umāmah/);
  });

  for (const locale of ['en', 'ar'] as const) {
    test(`Adam (${locale}): first in the Prophets lane, before every culture, with no date`, async ({
      page,
    }) => {
      // Around 40,000 years ago, zoomed in: Adam (before 65,000 years ago) and the bands apart.
      await page.goto(`/${locale}?t=-40ka`);
      await ready(page);
      for (let i = 0; i < 3; i++)
        await page.getByRole('button', { name: ZOOM_IN[locale], exact: true }).first().click();
      const lane = page.getByTestId('lane-prophets');
      const adam = lane.locator('[data-lane-item="adam"]');
      await expect(adam).toHaveAttribute('data-tier', 'first', { timeout: 30_000 });
      const name = (await adam.getAttribute('aria-label')) ?? '';
      expect(name).toContain(
        locale === 'en'
          ? 'First human in Islamic belief — scripture gives no date'
          : 'أول البشر في العقيدة الإسلامية — لم يحدد النص تاريخاً',
      );
      // No numeric date anywhere in his name or tooltip (Latin or Arabic-Indic digits).
      expect(name).not.toMatch(/[0-9٠-٩]/);
      expect((await adam.getAttribute('title')) ?? '').not.toMatch(/[0-9٠-٩]/);
      // First: his mark comes before every other prophet's mark and every civilization band
      // (inline start: left in English, right in Arabic).
      const marks = await page.evaluate((rtl) => {
        const at = (el: Element, edge: 'start' | 'centre') => {
          const r = el.getBoundingClientRect();
          const x = edge === 'centre' ? r.left + r.width / 2 : rtl ? r.right : r.left;
          return rtl ? -x : x;
        };
        const all = (sel: string, edge: 'start' | 'centre') =>
          [...document.querySelectorAll(sel)].map((e) => at(e, edge));
        return {
          adam: at(document.querySelector('[data-lane-item="adam"] .fx-tick')!, 'centre'),
          prophets: all(
            '[data-testid="lane-prophets"] [data-lane-item]:not([data-lane-item="adam"]) .fx-tick',
            'centre',
          ),
          // Every culture, state and settlement band, Aboriginal Australian peoples (65,000 years
          // ago) included: Ādam opens the human record before all of them.
          cultures: all('[data-testid="lane-civilizations"] button[data-period] .fx-band', 'start'),
          undated: document.querySelector('[data-order-band="first"]') ? 1 : 0,
        };
      }, locale === 'ar');
      expect(marks.cultures.length).toBeGreaterThan(0);
      expect(marks.undated).toBe(1); // his dashed undated stretch to Idrīs
      for (const x of [...marks.prophets, ...marks.cultures]) expect(marks.adam).toBeLessThan(x);
      // Choosing him opens the profile without moving time.
      const before = await page.getByRole('slider').getAttribute('aria-valuetext');
      await adam.click();
      await expect(page.getByTestId('prophet-dating')).toHaveAttribute('data-tier', 'unknown');
      expect(await page.getByRole('slider').getAttribute('aria-valuetext')).toBe(before);
    });
  }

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
  test.skip(DRAFTS, 'the prophets are visible (approved, or a drafts build)');
  await page.goto('/en?t=-850&focus=prophets');
  await ready(page);
  await expect(page.getByTestId('lane-prophets').locator('[data-lane-item]')).toHaveCount(0);
  await expect(page.getByTestId('prophet-stars')).toHaveCount(0);
});
