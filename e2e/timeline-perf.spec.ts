import { expect, test } from '@playwright/test';

/** Timing-sensitive timeline test; runs in the serial "perf" project (see playwright.config.ts). */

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
  // React has attached the handlers (a drag before hydration does nothing).
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-hydrated', 'true', {
    timeout: 30_000,
  });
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
