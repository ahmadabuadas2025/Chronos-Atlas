import { expect, test, type Browser, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

/**
 * Phase 12: one short video per animation, written to docs/videos/ (committed). Run on demand:
 *   E2E_VIDEOS=1 npx playwright test e2e/videos.spec.ts --project=chromium
 */
test.skip(process.env.E2E_VIDEOS !== '1', 'videos are recorded on demand (E2E_VIDEOS=1)');
test.describe.configure({ mode: 'serial' });

const SIZE = { width: 1280, height: 800 };
/** Recorded smaller than the viewport to keep the committed files small. */
const VIDEO = { width: 960, height: 600 };
const OUT = 'docs/videos';

async function record(
  browser: Browser,
  name: string,
  url: string,
  act: (page: Page) => Promise<void>,
) {
  mkdirSync(OUT, { recursive: true });
  const ctx = await browser.newContext({
    viewport: SIZE,
    recordVideo: { dir: 'test-results/videos-raw', size: VIDEO },
  });
  let video: ReturnType<Page['video']> = null;
  try {
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem('chronos-intro-seen', '1');
      } catch {
        /* about:blank */
      }
    });
    const page = await ctx.newPage();
    await page.goto(url);
    await expect(page.locator('[data-hydrated="true"]').first()).toBeAttached({ timeout: 30_000 });
    const map = page.getByTestId('world-map');
    if (await map.count())
      await expect(map).toHaveAttribute('data-status', 'ready', { timeout: 30_000 });
    await act(page);
    video = page.video();
  } finally {
    await ctx.close();
  }
  await video!.saveAs(`${OUT}/${name}.webm`);
}

test('video: border morphs, conquest waves and camera drift while playing', async ({ browser }) => {
  await record(browser, 'play-morph-waves-drift', '/en?t=620', async (page) => {
    await page.getByTestId('play').click();
    await page.waitForTimeout(7000);
    await page.getByTestId('play').click();
  });
});

test('video: travellers on the roads', async ({ browser }) => {
  await record(browser, 'travellers-roads', '/en?t=100', async (page) => {
    await page.getByRole('checkbox', { name: /Roads/ }).check();
    await page.keyboard.press('Escape');
    const box = (await page.getByTestId('world-map').boundingBox())!;
    await page.mouse.move(box.x + box.width * 0.35, box.y + box.height * 0.45);
    for (let i = 0; i < 2; i++) {
      await page.mouse.wheel(0, -320);
      await page.waitForTimeout(500);
    }
    await page.mouse.move(box.x + 5, box.y + box.height - 5);
    await page.waitForTimeout(6000);
  });
});

for (const locale of ['en', 'ar'] as const)
  test(`video: odometer year and spring handle (${locale})`, async ({ browser }) => {
    await record(
      browser,
      `odometer-spring-${locale}`,
      `/${locale}?t=632&focus=islam`,
      async (page) => {
        const handle = page.getByTestId('timeline-handle');
        await handle.focus();
        const later = locale === 'ar' ? 'ArrowLeft' : 'ArrowRight';
        for (let i = 0; i < 4; i++) {
          await page.keyboard.press(later);
          await page.waitForTimeout(450);
        }
        await page.keyboard.press('PageUp');
        await page.waitForTimeout(900);
        await page.keyboard.press('PageDown');
        await page.waitForTimeout(1200);
      },
    );
  });

test('video: era bands grow on hover, event ticks pop in', async ({ browser }) => {
  await record(browser, 'timeline-bands-ticks', '/en?t=1250&focus=islam', async (page) => {
    const bands = page.locator('[data-testid="lane-islamic-eras"] button');
    for (let i = 0; i < Math.min(5, await bands.count()); i++) {
      await bands.nth(i).hover({ force: true });
      await page.waitForTimeout(550);
    }
    const eras = page.locator('.fx-era');
    for (let i = 0; i < Math.min(3, await eras.count()); i++) {
      await eras.nth(i).hover({ force: true });
      await page.waitForTimeout(500);
    }
    await page.goto('/en/deep-time?t=-66Ma');
    await page.waitForTimeout(2500);
  });
});

test('video: credited pictures reveal like ink', async ({ browser }) => {
  await record(browser, 'ink-reveal', '/en?t=117', async (page) => {
    await page.getByRole('tab', { name: /Images/ }).click();
    await page.waitForTimeout(2500);
  });
});

for (const locale of ['en', 'ar'] as const)
  test(`video: story mode, Rise of Islam (${locale})`, async ({ browser }) => {
    await record(browser, `story-rise-of-islam-${locale}`, `/${locale}?t=1000`, async (page) => {
      await page.getByTestId('story-menu').click();
      await page.locator('button[data-story="rise-of-islam"]').click();
      await page.waitForTimeout(2500);
      for (let i = 0; i < 3; i++) {
        await page.getByTestId('story-next').click();
        await page.waitForTimeout(2500);
      }
    });
  });

test('video: story mode, Age of Dinosaurs (deep time)', async ({ browser }) => {
  await record(browser, 'story-age-of-dinosaurs', '/en/deep-time?t=-300Ma', async (page) => {
    await page.getByTestId('story-menu').click();
    await page.locator('button[data-story="age-of-dinosaurs"]').click();
    await page.waitForTimeout(2200);
    for (let i = 0; i < 4; i++) {
      await page.getByTestId('story-next').click();
      await page.waitForTimeout(2000);
    }
  });
});
