import { expect, test } from '@playwright/test';

/**
 * Phase 6 timing: during playback the Chronicle shows skeletons once per burst, never
 * flickering. Timing-sensitive, so it runs in the serial "perf" project.
 */

test.use({ viewport: { width: 1440, height: 900 } });

const chronicle = (page: import('@playwright/test').Page) => page.getByTestId('chronicle');

async function loaded(page: import('@playwright/test').Page) {
  await expect(chronicle(page).getByTestId('chronicle-event').first()).toBeVisible({
    timeout: 30_000,
  });
}

test('playback shows skeletons once per burst and never flashes', async ({ page }) => {
  await page.goto('/en?t=100');
  await loaded(page);
  // Record every change of the stale flag while the timeline plays.
  await page.evaluate(() => {
    const el = document.querySelector('[data-testid="chronicle"]')!;
    (window as unknown as { staleLog: string[] }).staleLog = [];
    new MutationObserver(() =>
      (window as unknown as { staleLog: string[] }).staleLog.push(el.getAttribute('data-stale')!),
    ).observe(el, { attributes: true, attributeFilter: ['data-stale'] });
  });
  // 25 steps 60 ms apart, timed inside the page: driving them from the test runner put an IPC
  // round trip into every gap, and under load one gap passed 300 ms, which the app rightly
  // treats as the end of a burst (the test, not the app, was flaky).
  await page.evaluate(async () => {
    const slider = document.querySelector('[role="slider"]') as HTMLElement;
    slider.focus();
    for (let i = 0; i < 25; i++) {
      slider.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      await new Promise((r) => setTimeout(r, 60));
    }
  });
  await expect(chronicle(page)).toHaveAttribute('data-stale', 'false', { timeout: 5_000 });
  const log = await page.evaluate(() => (window as unknown as { staleLog: string[] }).staleLog);
  // One skeleton phase for the whole burst: true once, then false once.
  expect(log).toEqual(['true', 'false']);
  // Settled: real content (or [NO DATA]) again, no skeletons left.
  await expect(chronicle(page).getByTestId('chronicle-skeleton')).toHaveCount(0);
});
