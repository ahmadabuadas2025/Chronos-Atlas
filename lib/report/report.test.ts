import { describe, expect, it, vi } from 'vitest';
import { handleReport, reportsEnabled } from './handler';
import { buildIssue, neutralize, reportInput } from './issue';
import { RateLimiter } from './rateLimit';

const good = {
  record: 'figures/harun-al-rashid',
  title: 'Harun al-Rashid',
  message: 'His reign began in 786, not 785.',
  source: 'https://example.org/x',
  page: '/en?t=800',
  locale: 'en',
  website: '',
};

const req = (body: unknown, ip = '1.2.3.4') =>
  new Request('http://localhost/api/report-error', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
    body: JSON.stringify(body),
  });

const deps = (over: Partial<Parameters<typeof handleReport>[1]> = {}) => ({
  env: { ERROR_REPORTS_GITHUB_TOKEN: 'tok_12345678', ERROR_REPORTS_REPO: 'o/r' },
  fetch: vi.fn(async () => new Response('{}', { status: 201 })) as unknown as typeof fetch,
  recordExists: async (r: string) => r === 'figures/harun-al-rashid',
  siteUrl: 'https://atlas.example',
  perClient: new RateLimiter([{ max: 2, windowMs: 60_000 }]),
  global: new RateLimiter([{ max: 100, windowMs: 60_000 }]),
  now: 1_000_000,
  ...over,
});

describe('report input and issue', () => {
  it('accepts a good report and rejects bad ones', () => {
    expect(reportInput.safeParse(good).success).toBe(true);
    expect(reportInput.safeParse({ ...good, website: 'spam' }).success).toBe(false);
    expect(reportInput.safeParse({ ...good, record: 'polities/x' }).success).toBe(false);
    expect(reportInput.safeParse({ ...good, message: 'short' }).success).toBe(false);
    expect(reportInput.safeParse({ ...good, source: 'javascript:alert(1)' }).success).toBe(false);
    expect(reportInput.safeParse({ ...good, extra: 1 }).success).toBe(false);
  });
  it('builds an issue without mentions or HTML', () => {
    expect(neutralize('@owner <b>')).toBe('@​owner &lt;b>');
    const i = buildIssue(
      reportInput.parse({ ...good, message: 'cc @someone please' }),
      'https://atlas.example/',
    );
    expect(i.labels).toEqual(['error-report']);
    expect(i.body).toContain('https://atlas.example/en?t=800');
    expect(i.body).not.toMatch(/@someone/);
  });
});

describe('handleReport', () => {
  it('is off without a token', async () => {
    expect((await handleReport(req(good), deps({ env: {} }))).status).toBe(503);
  });
  it('files an issue, then rate-limits the same client', async () => {
    const d = deps();
    expect((await handleReport(req(good), d)).status).toBe(201);
    expect(d.fetch).toHaveBeenCalledTimes(1);
    expect((await handleReport(req(good), d)).status).toBe(201);
    const r = await handleReport(req(good), d);
    expect(r.status).toBe(429);
    expect(r.headers.get('retry-after')).toBe('60');
    expect((await handleReport(req(good, '5.6.7.8'), d)).status).toBe(201);
  });
  it('refuses unknown records and invalid bodies', async () => {
    expect((await handleReport(req({ ...good, record: 'figures/nobody' }), deps())).status).toBe(
      404,
    );
    expect((await handleReport(req({ ...good, message: '' }), deps())).status).toBe(400);
  });
  it('reports GitHub failures as 502', async () => {
    const f = vi.fn(async () => new Response('', { status: 500 })) as unknown as typeof fetch;
    expect((await handleReport(req(good), deps({ fetch: f }))).status).toBe(502);
  });
});

describe('RateLimiter', () => {
  it('opens again after the window', () => {
    const l = new RateLimiter([{ max: 1, windowMs: 1000 }]);
    expect(l.hit('a', 0)).toBe(0);
    expect(l.hit('a', 500)).toBe(500);
    expect(l.hit('a', 1000)).toBe(0);
  });
});

describe('reportsEnabled', () => {
  it('is on only with a token and an owner/name repository', () => {
    expect(reportsEnabled({})).toBe(false);
    expect(reportsEnabled({ ERROR_REPORTS_GITHUB_TOKEN: 't', ERROR_REPORTS_REPO: 'o/r' })).toBe(
      true,
    );
    expect(reportsEnabled({ ERROR_REPORTS_GITHUB_TOKEN: 't', ERROR_REPORTS_REPO: 'nope' })).toBe(
      false,
    );
  });
});
