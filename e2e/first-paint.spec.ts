import { expect, test } from '@playwright/test';

const URL = '/ar/country/egy?t=632&focus=islam';
const EXPECTED = '٦٣٢ م / ١٠–١١ هـ'; // Islamic focus: CE, then the Hijri years it overlaps
const DEFAULT_YEAR_AR = '١٠٠٠'; // DEFAULT_TIME is 1000 CE

test.describe('first paint uses the URL state', () => {
  test('server HTML already shows the year from the URL (no JS)', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto(URL);

    const label = page.getByTestId('chronicle-time');
    await expect(label).toHaveText(EXPECTED);
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.getByRole('button', { name: 'التاريخ الإسلامي' }).first()).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // Rendered text only: the message catalog in the page data legitimately contains ١٠٠٠.
    expect(await page.locator('body').innerText()).not.toContain(DEFAULT_YEAR_AR);
    await context.close();
  });

  test('the label never shows the default year while hydrating', async ({ page }) => {
    // Record every value the label takes, from the first parsed node onwards.
    await page.addInitScript(() => {
      const seen: string[] = [];
      (window as unknown as { __labels: string[] }).__labels = seen;
      const record = () => {
        const el = document.querySelector('[data-testid="chronicle-time"]');
        if (el && el.textContent !== seen[seen.length - 1]) seen.push(el.textContent ?? '');
      };
      new MutationObserver(record).observe(document, {
        subtree: true,
        childList: true,
        characterData: true,
      });
    });

    await page.goto(URL);
    await page.waitForLoadState('networkidle');
    await expect(page.getByTestId('chronicle-time')).toHaveText(EXPECTED);
    await expect(page).toHaveURL(/t=632/);

    const labels = await page.evaluate(
      () => (window as unknown as { __labels: string[] }).__labels,
    );
    expect(labels.length).toBeGreaterThan(0);
    for (const value of labels) expect(value).toBe(EXPECTED);
  });
});
