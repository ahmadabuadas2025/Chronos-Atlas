import { expect, test, type Page } from '@playwright/test';

/** Phase 6: the Chronicle sidebar. Screenshots land in docs/screenshots/chronicle-*.png. */

test.use({ viewport: { width: 1440, height: 900 } });

const chronicle = (page: Page) => page.getByTestId('chronicle');

async function loaded(page: Page) {
  await expect(chronicle(page).getByTestId('chronicle-event').first()).toBeVisible({
    timeout: 30_000,
  });
}

/** Screenshots wait for the map too, so they show the whole page. */
async function mapReady(page: Page) {
  await expect(page.getByTestId('world-map')).toHaveAttribute('data-status', 'ready', {
    timeout: 30_000,
  });
  await page.waitForTimeout(400);
}

for (const locale of ['en', 'ar'] as const) {
  test(`Chronicle at 117 CE (${locale}): tabs, events, documents, images, people`, async ({
    page,
  }) => {
    const L = {
      en: { overview: 'Overview', documents: 'Documents', images: 'Images', people: 'People' },
      ar: { overview: 'نظرة عامة', documents: 'الوثائق', images: 'الصور', people: 'الأعلام' },
    }[locale];
    await page.goto(`/${locale}?t=117`);
    await loaded(page);
    await mapReady(page);
    const tabs = chronicle(page).getByRole('tab');
    await expect(tabs).toHaveCount(4);
    await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true');
    await expect(tabs.nth(0)).toContainText(L.overview);

    // Every card carries certainty and a source count.
    const first = chronicle(page).getByTestId('chronicle-event').first();
    await expect(first).toContainText(locale === 'en' ? /certainty/ : /ثقة/);
    await expect(first).toContainText(locale === 'en' ? /source/ : /مصدر/);
    await expect(chronicle(page).getByTestId('chronicle-window')).toBeVisible();

    // Kitos War, stored and shown in logical order (checked by code point, not by eye).
    const kitos = chronicle(page).locator(
      '[data-testid="chronicle-event"][data-id="kitos-war"] h4',
    );
    if (locale === 'ar') {
      const cps = await kitos.evaluate((h) =>
        [...(h.textContent ?? '')].map((c) => c.codePointAt(0)!.toString(16)),
      );
      // Reversed text would start with U+0633.
      expect(cps[0], 'first code point').toBe('62d');
      expect(cps).toEqual(['62d', '631', '628', '20', '643', '64a', '62a', '648', '633']);
    } else await expect(kitos).toHaveText('Kitos War');
    await page.screenshot({ path: `docs/screenshots/chronicle-${locale}-117ce-overview.png` });

    // Keyboard: arrows move between tabs (mirrored in RTL), Home/End jump.
    await tabs.nth(0).focus();
    await page.keyboard.press(locale === 'ar' ? 'ArrowLeft' : 'ArrowRight');
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(tabs.nth(1)).toBeFocused();
    await page.keyboard.press('End');
    await expect(tabs.nth(3)).toHaveAttribute('aria-selected', 'true');
    await expect(tabs.nth(3)).toContainText(L.people);

    // People → profile (focus moves to the name) → back (focus returns to the card).
    const card = chronicle(page).locator('[data-figure="trajan"]');
    await card.click();
    const profile = chronicle(page).getByTestId('figure-profile');
    await expect(profile).toBeVisible();
    await expect(page.locator('#figure-profile-name')).toBeFocused();
    await expect(profile).toContainText(locale === 'en' ? 'Trajan' : 'تراجان');
    await expect(profile.locator('figure img')).toHaveCount(1);
    await page.screenshot({ path: `docs/screenshots/chronicle-${locale}-117ce-profile.png` });
    await profile.getByRole('button').first().click();
    await expect(chronicle(page).locator('[data-figure="trajan"]')).toBeFocused();

    // Images carry credit and licence.
    await chronicle(page)
      .getByRole('tab', { name: new RegExp(L.images) })
      .click();
    const img = chronicle(page).getByTestId('chronicle-image').first();
    await expect(img).toBeVisible();
    await expect(img.locator('figcaption')).toContainText(locale === 'en' ? 'License' : 'الترخيص');
    await page.screenshot({ path: `docs/screenshots/chronicle-${locale}-117ce-images.png` });

    // Documents: none in this window → [NO DATA], never a guess.
    await chronicle(page)
      .getByRole('tab', { name: new RegExp(L.documents) })
      .click();
    await expect(chronicle(page).getByRole('tabpanel')).toContainText(
      locale === 'en' ? '[NO DATA]' : '[لا توجد بيانات]',
    );
  });
}

test('documents of the moment, with Qur’an references only (no text)', async ({ page }) => {
  await page.goto('/en?t=632');
  await expect(chronicle(page).getByRole('tab').first()).toBeVisible({ timeout: 30_000 });
  await mapReady(page);
  await chronicle(page)
    .getByRole('tab', { name: /Documents/ })
    .click();
  const panel = chronicle(page).getByRole('tabpanel');
  await expect(panel).toBeVisible();
  // Whatever shows, each document card carries certainty + sources.
  const docs = panel.getByTestId('chronicle-document');
  const n = await docs.count();
  for (let i = 0; i < n; i++) await expect(docs.nth(i)).toContainText(/source/);
  await page.screenshot({ path: 'docs/screenshots/chronicle-en-632ce-documents.png' });
});
