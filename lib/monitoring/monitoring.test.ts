import { describe, expect, it } from 'vitest';
import { analyticsConfig } from './analytics';
import { SENTRY_DATA } from './sentry';

describe('monitoring', () => {
  it('analytics (Plausible) only with a domain, https only, and can be turned off', () => {
    expect(analyticsConfig({})).toBeNull();
    expect(analyticsConfig({ PLAUSIBLE_DOMAIN: 'atlas.example.org' })).toEqual({
      domain: 'atlas.example.org',
      src: 'https://plausible.io/js/script.js',
    });
    expect(
      analyticsConfig({ PLAUSIBLE_DOMAIN: 'atlas.example.org', ATLAS_ANALYTICS: '0' }),
    ).toBeNull();
    expect(analyticsConfig({ PLAUSIBLE_DOMAIN: '"><script>' })).toBeNull();
    expect(
      analyticsConfig({ PLAUSIBLE_DOMAIN: 'a.org', PLAUSIBLE_SCRIPT_URL: 'http://x.org/s.js' }),
    ).toBeNull();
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
