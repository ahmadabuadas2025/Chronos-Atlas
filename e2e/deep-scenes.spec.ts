import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { RELIGIOUS_SHOWN } from './religious';

/**
 * Deep-time scenes (DEEP_TIME_SCENES): before 10,000 BCE the map panel shows the scene; from
 * 10,000 BCE on, the map. The scene tests need a build made with DEEP_TIME_SCENES=1 and the
 * same variable set for Playwright; the default (production) build checks that nothing
 * changes with the flag off.
 */
const SCENES = process.env.DEEP_TIME_SCENES === '1';

test.use({ viewport: { width: 1440, height: 900 } });

async function hydrated(page: Page) {
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-hydrated', 'true', {
    timeout: 30_000,
  });
}

const scene = (page: Page) => page.getByTestId('deep-time-stage');

/** Waits for the scene to show `stage` and the canvas to have drawn for a moment. */
async function atStage(page: Page, stage: string) {
  await expect(scene(page)).toHaveAttribute('data-stage', stage, { timeout: 30_000 });
  await expect(page.locator('[data-testid$="-canvas"]')).toBeAttached({ timeout: 30_000 });
  await page.waitForTimeout(2500);
}

/** Scenes B and C: URL time, stage, and what the globe must show then. */
const EARTH = [
  ['-4.54Ga', 'earth-forms', {}],
  ['-4.53Ga', 'molten-earth', {}],
  ['-4.51Ga', 'moon-impact', {}],
  ['-4.404Ga', 'crust-cools', {}],
  ['-4.3Ga', 'first-oceans', {}],
  ['-4.03Ga', 'oldest-rocks', { noContinents: true }],
  ['-2.43Ga', 'oxygen', { noContinents: true, effect: 'great-oxidation' }],
  ['-1Ga', 'plates', { snapshot: '1000-950' }],
  ['-716.5Ma', 'snowball', { effect: 'cryogenian-snowball' }],
  ['-538.8Ma', 'cambrian', {}],
  ['-320Ma', 'pangea', { snapshot: '350-300' }],
  ['-230Ma', 'dinosaurs', { effect: 'first-dinosaurs-site', site: 'Ischigualasto' }],
  ['-66Ma', 'k-pg', { effect: 'chicxulub-impact', site: 'Chicxulub' }],
  ['-2.7Ma', 'ice-ages', {}],
  ['-26.5ka', 'glacial-maximum', { sea: true }],
  ['-20ka', 'deglaciation', { sea: true, site: 'White Sands' }],
] as const;

const STAGES = [
  ['-13.82Ga', 'cosmos-big-bang', 'before'],
  ['-13.787Ga', 'cosmos-big-bang', 'big-bang'],
  ['-13.78662Ga', 'cosmos-first-light', 'first-light'],
  ['-13.76Ga', 'cosmos-dark-ages', 'dark-ages'],
  ['-13.7Ga', 'cosmos-first-stars', 'first-stars'],
  ['-13.4Ga', 'cosmos-first-galaxies', 'first-galaxies'],
  ['-9Ga', 'cosmos-milky-way', 'milky-way'],
  ['-4.56Ga', 'cosmos-sun', 'sun'],
] as const;

test.describe('scenes on', () => {
  test.skip(!SCENES, 'needs a build with DEEP_TIME_SCENES=1');

  test('the map from 10,000 BCE exactly; the scene before it', async ({ page }) => {
    // 12,026 years ago = 10,001 BCE: the scene.
    await page.goto('/en?t=-12.026ka');
    await hydrated(page);
    await expect(scene(page)).toBeVisible({ timeout: 30_000 });
    // 12,025 years ago = 10,000 BCE: the map, no scene.
    await page.goto('/en?t=-12.025ka');
    await hydrated(page);
    await expect(page.getByTestId('world-map')).toBeVisible();
    await expect(scene(page)).toHaveCount(0);
    // Moving back into deep time with the keyboard brings the scene back.
    await page.getByRole('slider').focus();
    await page.keyboard.press('Home');
    await expect(scene(page)).toBeVisible({ timeout: 30_000 });
  });

  for (const locale of ['en', 'ar'] as const) {
    test(`each cosmos stage (${locale}): caption from its record, certainty, sources`, async ({
      page,
    }) => {
      test.setTimeout(180_000);
      for (const [t, stage, name] of STAGES) {
        await page.goto(`/${locale}?t=${t}`);
        await hydrated(page);
        await atStage(page, stage);
        const caption = page.getByTestId('stage-caption');
        await expect(caption.locator('h2')).not.toBeEmpty();
        await expect(page.getByTestId('stage-label')).not.toBeEmpty();
        await page
          .locator('#map-stage')
          .screenshot({ path: `docs/screenshots/deep-time-scene-${name}-${locale}.png` });
        await caption.locator('summary').click();
        await expect(page.getByTestId('stage-sources').locator('q').first()).toBeVisible();
      }
    });
  }

  for (const locale of ['en', 'ar'] as const)
    test(`axe (${locale}): the scene and its caption`, async ({ page }) => {
      await page.goto(`/${locale}?t=-9Ga`);
      await hydrated(page);
      await atStage(page, 'cosmos-milky-way');
      await page.getByTestId('stage-caption').locator('summary').click();
      const result = await new AxeBuilder({ page })
        .include('#map-stage')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(result.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    });

  test('stage buttons step through every stage, first light included', async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto('/en?t=-13.82Ga');
    await hydrated(page);
    await atStage(page, 'cosmos-big-bang');
    for (const stage of [...STAGES.slice(2).map((s) => s[1]), ...EARTH.map((s) => s[1])]) {
      await page.getByTestId('stage-next').click();
      await expect(scene(page)).toHaveAttribute('data-stage', stage);
    }
    await expect(page.getByTestId('stage-next')).toBeDisabled();
    await page.getByTestId('stage-previous').click();
    await expect(scene(page)).toHaveAttribute('data-stage', 'glacial-maximum');
  });

  for (const locale of ['en', 'ar'] as const) {
    test(`Earth forming and the changing Earth (${locale}): every stage`, async ({ page }) => {
      test.setTimeout(300_000);
      for (const [t, stage, want] of EARTH) {
        await page.goto(`/${locale}?t=${t}`);
        await hydrated(page);
        await atStage(page, stage);
        const caption = page.getByTestId('stage-caption');
        await expect(caption.locator('h2')).not.toBeEmpty();
        const w = want as {
          noContinents?: boolean;
          snapshot?: string;
          effect?: string;
          site?: string;
          sea?: boolean;
        };
        if (w.snapshot) await expect(scene(page)).toHaveAttribute('data-snapshot', w.snapshot);
        if (w.noContinents) {
          await expect(scene(page)).toHaveAttribute('data-snapshot', '');
          await expect(page.getByTestId('globe-credit')).toBeVisible();
        }
        if (w.effect)
          await expect(scene(page)).toHaveAttribute(
            'data-effects',
            new RegExp(`\\b${w.effect}\\b`),
          );
        if (w.site && locale === 'en')
          await expect(page.getByTestId('globe-sites')).toContainText(w.site);
        if (w.sea) {
          await expect(scene(page)).not.toHaveAttribute('data-sea', '');
          await expect(page.getByTestId('sea-level')).toBeVisible();
        }
        await page
          .locator('#map-stage')
          .screenshot({ path: `docs/screenshots/deep-time-scene-${stage}-${locale}.png` });
        await caption.locator('summary').click();
        await expect(page.getByTestId('stage-sources').locator('q').first()).toBeVisible();
      }
    });
  }

  test('the globe flattens into the map projection before 10,000 BCE', async ({ page }) => {
    await page.goto('/en?t=-20ka');
    await hydrated(page);
    await atStage(page, 'deglaciation');
    await expect(scene(page)).toHaveAttribute('data-flat', '0.000');
    await page.goto('/en?t=-13.025ka');
    await hydrated(page);
    await expect(scene(page)).toHaveAttribute('data-flat', '0.500', { timeout: 30_000 });
    await page.waitForTimeout(2500);
    await page
      .locator('#map-stage')
      .screenshot({ path: 'docs/screenshots/deep-time-handover-en.png' });
  });

  test('timeline stage markers reach every stage, first light by its group', async ({ page }) => {
    await page.goto('/en?t=-9Ga');
    await hydrated(page);
    const lane = page.getByTestId('lane-scene-stages');
    await expect(lane.locator('[data-scene-stage], [data-scene-group]').first()).toBeVisible({
      timeout: 30_000,
    });
    const group = lane.locator('[data-scene-group~="cosmos-first-light"]');
    const single = lane.locator('button[data-scene-stage="cosmos-first-light"]');
    if (await group.count()) {
      await group.click();
      await page
        .getByTestId('scene-stage-list')
        .getByRole('button', { name: /First light/ })
        .click();
    } else await single.click();
    await expect(scene(page)).toHaveAttribute('data-stage', 'cosmos-first-light');
    await expect(page).toHaveURL(/t=-13\.78662Ga/);
  });

  test('the first dinosaurs: a paleoart picture with credit and licence', async ({ page }) => {
    await page.goto('/en?t=-230Ma');
    await hydrated(page);
    const chronicle = page.getByTestId('chronicle');
    await chronicle.getByRole('tab', { name: /Images/ }).click();
    const img = chronicle.getByTestId('chronicle-image').filter({ hasText: 'Herrerasaurus' });
    await expect(img).toBeVisible({ timeout: 30_000 });
    await expect(img.locator('figcaption')).toContainText('CC BY-SA 4.0');
  });

  test('the sacred-texts card is a draft: not shown or served in production', async ({ page }) => {
    test.skip(RELIGIOUS_SHOWN, 'approved (or a drafts build): it shows');
    await page.goto('/en/deep-time?t=-4.5Ga');
    await hydrated(page);
    await expect(scene(page)).toHaveAttribute('data-scene', 'earth-forming', { timeout: 30_000 });
    await expect(page.getByTestId('scripture-card')).toHaveCount(0);
    const data = await page.evaluate(() => fetch('/api/deep-scenes').then((r) => r.json()));
    expect(data.cards).toEqual([]);
  });

  test('drafts build: the sacred-texts card beside Earth forming on the deep-time page', async ({
    page,
  }) => {
    test.skip(!RELIGIOUS_SHOWN, 'a draft: needs approval or ATLAS_SHOW_DRAFTS=1');
    await page.goto('/en/deep-time?t=-4.5Ga');
    await hydrated(page);
    const card = page.getByTestId('scripture-card');
    await expect(card).toBeVisible({ timeout: 30_000 });
    await expect(card).toContainText('21:30');
    await expect(page.getByTestId('stage-caption')).not.toContainText('21:30');
    await scene(page).screenshot({ path: 'docs/screenshots/deep-time-scripture-card-en.png' });
    // The world map is not the sacred lane: no card there.
    await page.goto('/en?t=-4.5Ga');
    await hydrated(page);
    await expect(scene(page)).toBeVisible();
    await expect(page.getByTestId('scripture-card')).toHaveCount(0);
  });

  test('dragging the timeline scrubs the scene', async ({ page }) => {
    await page.goto('/en?t=-13Ga');
    await hydrated(page);
    await atStage(page, 'cosmos-milky-way');
    const before = Number(await scene(page).getAttribute('data-progress'));
    await page.getByRole('slider').focus();
    for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowRight');
    await expect
      .poll(async () => Number(await scene(page).getAttribute('data-progress')))
      .toBeGreaterThan(before);
  });

  test('reduced motion: a still picture per stage, the same captions', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/en?t=-9Ga');
    await hydrated(page);
    await atStage(page, 'cosmos-milky-way');
    await expect(scene(page)).toHaveAttribute('data-motion', 'off');
    await expect(page.getByTestId('stage-caption')).toContainText('Still image');
    await expect(page.getByTestId('stage-caption').locator('h2')).toHaveText('The Milky Way');
  });

  test('deep-time page: the scene, with a switch back to the scale', async ({ page }) => {
    await page.goto('/en/deep-time?t=-9Ga');
    await hydrated(page);
    await atStage(page, 'cosmos-milky-way');
    await page.getByTestId('scene-view').getByRole('button', { name: 'Scale' }).click();
    await expect(scene(page)).toHaveCount(0);
    await expect(page.getByTestId('deep-scale')).toBeVisible();
    await page.getByTestId('scene-view').getByRole('button', { name: 'Scene' }).click();
    await expect(scene(page)).toBeVisible();
  });

  test('story mode steps through the cosmos', async ({ page }) => {
    await page.goto('/en/deep-time?t=-13.82Ga');
    await hydrated(page);
    await page.getByTestId('story-menu').click();
    await page.locator('button[data-story="the-cosmos"]').click();
    await expect(page.getByTestId('story-title')).toHaveText('Big Bang and expansion');
    await expect(scene(page)).toHaveAttribute('data-stage', 'cosmos-big-bang');
    await page.getByTestId('story-next').click();
    await expect(page.getByTestId('story-title')).toHaveText('First light');
    await expect(scene(page)).toHaveAttribute('data-stage', 'cosmos-first-light');
    await page.getByTestId('story-next').click();
    await expect(scene(page)).toHaveAttribute('data-stage', 'cosmos-dark-ages');
  });
});

test('scenes off: deep time shows today’s map panel and stories, no scene', async ({ page }) => {
  test.skip(SCENES, 'checks the build without DEEP_TIME_SCENES');
  await page.goto('/en?t=-66Ma');
  await hydrated(page);
  await expect(page.getByTestId('world-map')).toBeAttached();
  await expect(scene(page)).toHaveCount(0);
  await page.goto('/en/deep-time?t=-66Ma');
  await hydrated(page);
  await expect(page.getByTestId('deep-scale')).toBeVisible();
  await expect(scene(page)).toHaveCount(0);
  await expect(page.getByTestId('scene-view')).toHaveCount(0);
  expect(await page.evaluate(() => fetch('/api/stories').then((r) => r.json()))).not.toContainEqual(
    expect.objectContaining({ id: 'the-cosmos' }),
  );
});
