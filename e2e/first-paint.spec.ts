import { expect, test, type Page } from '@playwright/test';

/** Glyph counts per font family Chromium used to draw an element's text. */
async function renderedFonts(page: Page, selector: string): Promise<Record<string, number>> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
  const out: Record<string, number> = {};
  // The label's digits sit in nested <bdi>/<span> cells: collect every descendant.
  const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId, selector: '*' });
  for (const id of [nodeId, ...nodeIds]) {
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId: id });
    for (const f of fonts) out[f.familyName] = (out[f.familyName] ?? 0) + f.glyphCount;
  }
  await cdp.detach();
  return out;
}

const URL = '/ar/country/egy?t=632&focus=islam';
const EXPECTED = '٦٣٢ م / ١٠–١١ هـ'; // Islamic focus: CE, then the Hijri years it overlaps
const DEFAULT_YEAR_AR = '١٠٠٠'; // DEFAULT_TIME is 1000 CE

test.describe('first paint uses the URL state', () => {
  test('server HTML already shows the year from the URL (no JS)', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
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
    } finally {
      await context.close();
    }
  });

  test('Latin-digits setting (cookie): the server marks the page and the first paint draws Latin digits (no JS)', async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      await context.addCookies([{ name: 'chronos-digits', value: 'latn', url: baseURL! }]);
      const page = await context.newPage();
      await page.goto(URL);

      await expect(page.locator('html')).toHaveAttribute('data-digits', 'latn');
      const label = page.getByTestId('chronicle-time');
      await expect(label).toHaveText(EXPECTED); // the text is unchanged without scripts...
      // ...but every digit is drawn by the Latin-glyph digit font (Chromium reports the fonts it
      // used for the label's text).
      const fonts = await renderedFonts(page, '[data-testid="chronicle-time"]');
      const digits = [...EXPECTED].filter((c) => /[٠-٩]/.test(c)).length;
      // (At least one glyph per digit: nested nodes can be counted more than once.)
      expect(fonts['Chronos Digits Reem Kufi']).toBeGreaterThanOrEqual(digits);
    } finally {
      await context.close();
    }
  });

  test('without the cookie, Arabic-Indic digits are drawn as such (no JS)', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      await page.goto(URL);
      await expect(page.locator('html')).toHaveAttribute('data-digits', 'arab');
      const fonts = await renderedFonts(page, '[data-testid="chronicle-time"]');
      expect(Object.keys(fonts).some((f) => f.startsWith('Chronos Digits'))).toBe(false);
    } finally {
      await context.close();
    }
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

test('extension attributes on <html> (Grammarly) cause no hydration error; server attributes stay', async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: 'chronos-digits', value: 'latn', url: baseURL ?? 'http://localhost:3100' },
  ]);
  // The server HTML itself carries lang, dir and data-digits.
  const html = await (await page.request.get('/ar?t=632')).text();
  expect(html).toMatch(/<html[^>]*\blang="ar"/);
  expect(html).toMatch(/<html[^>]*\bdir="rtl"/);
  expect(html).toMatch(/<html[^>]*\bdata-digits="latn"/);

  // What Grammarly does: attributes on <html> before React hydrates.
  await page.addInitScript(() => {
    const mark = () => {
      document.documentElement.setAttribute('data-grammarly-shadow-root', 'true');
      document.documentElement.setAttribute('data-new-gr-c-s-check-loaded', '14.1');
    };
    if (document.documentElement) mark();
    else document.addEventListener('readystatechange', mark, { once: true });
  });
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' && /hydrat|did not match|server rendered/i.test(m.text()))
      errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/ar?t=632');
  await expect(page.locator('[data-hydrated="true"]').first()).toBeAttached();
  await expect(page.locator('html')).toHaveAttribute('data-grammarly-shadow-root', 'true');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('html')).toHaveAttribute('data-digits', 'latn');
  expect(errors).toEqual([]);
});
