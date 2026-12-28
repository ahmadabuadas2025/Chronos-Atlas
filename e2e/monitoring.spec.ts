import { expect, test } from '@playwright/test';

/** Analytics (Plausible) and error monitoring (Sentry) stay off unless configured (local, CI). */
test('no analytics or Sentry without their settings', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.goto('/en?t=632');
  await page.waitForLoadState('load');
  await page.waitForTimeout(1500);
  expect(await page.locator('script[data-domain]').count()).toBe(0);
  expect(requests.filter((u) => /plausible|_vercel|sentry/i.test(u))).toEqual([]);
});
