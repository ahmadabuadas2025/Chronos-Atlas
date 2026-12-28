import { expect, test, type Page } from '@playwright/test';

/**
 * Records written by agents (the Historian pipeline, chronos-research-crew): the AI-verified
 * badge and "Report an error". al-Saffah (750–754) and al-Mansur came in through PR #1. HIDE_AGENT_RECORDS is covered in lib/data/data.test.ts.
 */
test.use({ viewport: { width: 1440, height: 900 } });

const chronicle = (page: Page) => page.getByTestId('chronicle');

async function people(page: Page, locale: 'en' | 'ar') {
  await page.goto(`/${locale}?t=752`);
  await expect(chronicle(page).getByRole('tab').first()).toBeVisible({ timeout: 30_000 });
  await chronicle(page).getByRole('tab').nth(3).click();
  return chronicle(page).locator('[data-figure="al-saffah"]');
}

for (const locale of ['en', 'ar'] as const) {
  test(`AI-verified badge on an agent record (${locale})`, async ({ page }) => {
    const card = await people(page, locale);
    await expect(card).toBeVisible({ timeout: 30_000 });
    const badge = card.getByTestId('ai-verified');
    await expect(badge).toBeVisible();
    await expect(badge).toContainText(
      locale === 'en' ? 'AI-verified' : '\u062a\u062d\u0642\u0651\u0642',
    );
    // The accessible name of the card says so too.
    await expect(card).toHaveAttribute('aria-label', /AI-verified|\u062a\u062d\u0642\u0651\u0642/);
    await card.click();
    const profile = chronicle(page)
      .locator('section')
      .filter({ has: page.getByTestId('ai-verified') })
      .first();
    await expect(profile.getByTestId('ai-verified')).toBeVisible();
    // A record people wrote has no badge.
    await chronicle(page).getByRole('tab').nth(0).click();
    await expect(
      chronicle(page).getByTestId('chronicle-event').first().getByTestId('ai-verified'),
    ).toHaveCount(0);
  });
}

test('Report an error on an agent record (only when the server can file reports)', async ({
  page,
}) => {
  const card = await people(page, 'en');
  const on = await page.evaluate(() => document.documentElement.dataset.errorReports === '1');
  test.skip(
    !on,
    'start the server with ERROR_REPORTS_GITHUB_TOKEN and ERROR_REPORTS_REPO to run this',
  );
  let sent: Record<string, unknown> | null = null;
  await page.route('**/api/report-error', async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ status: 201, json: { ok: true } });
  });
  await card.click();
  const button = chronicle(page).getByTestId('report-error').first();
  await button.click();
  const dialog = page.getByRole('dialog', { name: 'Report an error' });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('What is wrong').fill('The reign started in 749 according to my source.');
  await dialog.getByRole('button', { name: 'Send report' }).click();
  await expect(dialog.getByRole('status')).toContainText('Thank you');
  expect(sent).toMatchObject({ record: 'figures/al-saffah', locale: 'en', website: '' });
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(button).toBeFocused();
});
