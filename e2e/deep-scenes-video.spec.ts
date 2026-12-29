import { expect, test, type Browser, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

/**
 * Short videos of the deep-time scenes, written to docs/videos/deep-time-*.webm. On demand,
 * against a build made with DEEP_TIME_SCENES=1:
 *   E2E_VIDEOS=1 DEEP_TIME_SCENES=1 npx playwright test e2e/deep-scenes-video.spec.ts --project=chromium
 */
test.skip(
  process.env.E2E_VIDEOS !== '1' || process.env.DEEP_TIME_SCENES !== '1',
  'recorded on demand (E2E_VIDEOS=1, DEEP_TIME_SCENES=1)',
);
test.describe.configure({ mode: 'serial', timeout: 120_000 });

const SIZE = { width: 1280, height: 800 };
const VIDEO = { width: 960, height: 600 };
const OUT = 'docs/videos';

async function record(
  browser: Browser,
  name: string,
  url: string,
  act: (p: Page) => Promise<void>,
) {
  mkdirSync(OUT, { recursive: true });
  const ctx = await browser.newContext({
    viewport: SIZE,
    recordVideo: { dir: 'test-results/videos-raw', size: VIDEO },
  });
  let video: ReturnType<Page['video']> = null;
  try {
    const page = await ctx.newPage();
    await page.goto(url);
    await expect(page.getByTestId('timeline')).toHaveAttribute('data-hydrated', 'true', {
      timeout: 30_000,
    });
    await expect(page.getByTestId('cosmos-canvas')).toBeAttached({ timeout: 30_000 });
    await page.waitForTimeout(800);
    await act(page);
    video = page.video();
  } finally {
    await ctx.close();
  }
  await video!.saveAs(`${OUT}/${name}.webm`);
}

/** Stage by stage with the stage buttons, then a scrub along the timeline to the Sun. */
async function tour(page: Page) {
  for (const wait of [3200, 2200, 2000, 2200]) {
    await page.getByTestId('stage-next').click();
    await page.waitForTimeout(wait);
  }
  await page.getByRole('slider').focus();
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(110);
  }
  await page.waitForTimeout(1500);
  await page.getByTestId('stage-next').click();
  await page.waitForTimeout(2500);
}

test('video: the cosmos, Big Bang to the Sun (EN)', async ({ browser }) => {
  await record(browser, 'deep-time-cosmos-en', '/en?t=-13.82Ga', tour);
});

test('video: the cosmos (AR)', async ({ browser }) => {
  await record(browser, 'deep-time-cosmos-ar', '/ar?t=-13.82Ga', async (page) => {
    for (const wait of [3200, 2200, 2000]) {
      await page.getByTestId('stage-next').click();
      await page.waitForTimeout(wait);
    }
  });
});
