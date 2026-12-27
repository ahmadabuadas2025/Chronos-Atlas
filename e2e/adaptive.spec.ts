import { expect, test } from '@playwright/test';

/**
 * Adaptive quality (phase 14): slow frames while playing turn effects off one at a time,
 * travellers first, then conquest waves, then morphing, with a note; "Turn effects back on"
 * restores them all.
 */
test('slow frames while playing reduce effects in order; the user can turn them back on', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('/en?t=1000');
  const map = page.getByTestId('world-map');
  await expect(map).toHaveAttribute('data-status', 'ready', { timeout: 60_000 });
  await expect(page.getByTestId('timeline')).toHaveAttribute('data-hydrated', 'true');
  const box = map.locator('[data-effects-level]');
  await expect(box).toHaveAttribute('data-effects-level', '0');

  // Record every change of what is off, then make each frame take ~35 ms.
  await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>('[data-effects-level]')!;
    const seen: string[] = [];
    (window as unknown as { __effects: string[] }).__effects = seen;
    new MutationObserver(() => {
      const v = el.dataset.effectsOff ?? '';
      if (seen[seen.length - 1] !== v) seen.push(v);
    }).observe(el, { attributes: true, attributeFilter: ['data-effects-off'] });
    const burn = () => {
      const t = performance.now();
      while (performance.now() - t < 35) {
        /* a slow device */
      }
      requestAnimationFrame(burn);
    };
    requestAnimationFrame(burn);
  });

  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(box).toHaveAttribute('data-effects-level', '3', { timeout: 30_000 });
  await expect(page.getByTestId('effects-note')).toContainText('Effects reduced for smoothness');
  const order = await page.evaluate(() => (window as unknown as { __effects: string[] }).__effects);
  expect(order).toEqual(['travellers', 'travellers waves', 'travellers waves morph']);

  await page.getByTestId('effects-restore').click();
  await expect(box).toHaveAttribute('data-effects-level', '0');
  await expect(page.getByTestId('effects-note')).toHaveCount(0);
});
