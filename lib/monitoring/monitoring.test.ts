import { describe, expect, it } from 'vitest';
import { analyticsEnabled } from './analytics';
import { SENTRY_DATA } from './sentry';

describe('monitoring', () => {
  it('analytics only on Vercel, and can be turned off there', () => {
    expect(analyticsEnabled({})).toBe(false);
    expect(analyticsEnabled({ VERCEL: '1' })).toBe(true);
    expect(analyticsEnabled({ VERCEL: '1', ATLAS_ANALYTICS: '0' })).toBe(false);
  });
  it('Sentry collects no user info, cookies, headers or bodies', () => {
    expect(SENTRY_DATA).toMatchObject({
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
    });
  });
});
