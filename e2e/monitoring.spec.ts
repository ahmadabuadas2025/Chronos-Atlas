import { expect, test } from '@playwright/test';

/** Phase 15 prep: analytics and error monitoring stay off unless configured (local, CI). */
test('no Vercel analytics or Sentry without their settings', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.goto('/en?t=632');
  await page.waitForLoadState('load');
  await page.waitForTimeout(1500);
  expect(await page.locator('script[src*="/_vercel/"]').count()).toBe(0);
  expect(requests.filter((u) => /_vercel|sentry/i.test(u))).toEqual([]);
});
