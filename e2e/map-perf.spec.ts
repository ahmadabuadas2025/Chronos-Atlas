import { expect, test, type Page } from '@playwright/test';

/** Phase 5: map performance while the timeline moves (needs a hardware GPU). */

test.use({ viewport: { width: 1440, height: 900 } });

async function ready(page: Page) {
  await expect(page.getByTestId('world-map')).toHaveAttribute('data-status', 'ready', {
    timeout: 30_000,
  });
  await expect(page.locator('.map-label').first()).toBeVisible();
}

// Frame times need the real GPU: software GL (SwiftShader) spends ~400 ms per map frame.
test.use({
  launchOptions: { args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] },
});

test('60 fps while the time changes every frame across 1,200 years (500 BCE → 700 CE)', async ({
  page,
}) => {
  await page.goto('/en?t=-500');
  await ready(page);
  const renderer = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const d = gl?.getExtension('WEBGL_debug_renderer_info');
    return d ? String(gl!.getParameter(d.UNMASKED_RENDERER_WEBGL)) : 'unknown';
  });
  test.skip(/SwiftShader|llvmpipe/i.test(renderer), `no hardware GPU (${renderer})`);
  await page.locator('[data-zone="history"]').click();
  // Let the first load (land, first borders, shaders) finish: we measure the scrub itself.
  await page.waitForTimeout(1500);
  const r = await page.evaluate(async () => {
    const slider = document.querySelector('[role="slider"]') as HTMLElement;
    slider.focus();
    const frames: number[] = [];
    const longTasks: number[] = [];
    new PerformanceObserver((l) =>
      l.getEntries().forEach((e) => longTasks.push(Math.round(e.duration))),
    ).observe({ type: 'longtask' });
    let last = performance.now();
    await new Promise<void>((done) => {
      let i = 0;
      const step = (t: number) => {
        frames.push(t - last);
        last = t;
        slider.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
        if (++i < 140) requestAnimationFrame(step);
        else done();
      };
      requestAnimationFrame(step);
    });
    const s = frames.slice(1).sort((a, b) => a - b);
    return {
      median: s[s.length >> 1]!,
      p90: s[Math.floor(s.length * 0.9)]!,
      longTasks,
      label: slider.getAttribute('aria-valuetext'),
    };
  });
  console.log(`time steps every frame: ${JSON.stringify(r)}`);
  expect(r.label).toBe('700 CE');
  expect(r.median).toBeLessThan(18);
  expect(r.p90).toBeLessThan(20);
  expect(r.longTasks.filter((d) => d > 100)).toEqual([]);
  // After the scrub, the map settles on the new moment.
  await expect(page.getByTestId('map-count')).not.toContainText(/0$/);
});

test('60 fps while playing (Play button), with the Top events window animating', async ({
  page,
}) => {
  await page.goto('/en?t=-500');
  await ready(page);
  const renderer = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    const d = gl?.getExtension('WEBGL_debug_renderer_info');
    return d ? String(gl!.getParameter(d.UNMASKED_RENDERER_WEBGL)) : 'unknown';
  });
  test.skip(/SwiftShader|llvmpipe/i.test(renderer), `no hardware GPU (${renderer})`);
  await page.locator('[data-zone="history"]').click();
  await page.waitForTimeout(1500);
  await page.getByTestId('play').click();
  const r = await page.evaluate(async () => {
    const frames: number[] = [];
    let last = performance.now();
    await new Promise<void>((done) => {
      let i = 0;
      const step = (t: number) => {
        frames.push(t - last);
        last = t;
        if (++i < 180) requestAnimationFrame(step);
        else done();
      };
      requestAnimationFrame(step);
    });
    const s = frames.slice(1).sort((a, b) => a - b);
    return { median: s[s.length >> 1]!, p90: s[Math.floor(s.length * 0.9)]! };
  });
  await page.getByTestId('play').click();
  console.log(`playing: ${JSON.stringify(r)}`);
  expect(r.median).toBeLessThan(18);
  expect(r.p90).toBeLessThan(20);
});
