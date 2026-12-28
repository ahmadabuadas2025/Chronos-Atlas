import { describe, expect, it } from 'vitest';
import { reportsEnabled } from '@/lib/report/handler';
import { adminLogins, authConfigured, isAdminLogin, researchLabUrl, safeReturnPath } from './admin';

describe('admin allowlist', () => {
  const env = { ADMIN_GITHUB_LOGINS: ' ahmadabuadas2025, Other-Admin ,, bad login ' };
  it('parses logins, case-insensitive, drops invalid ones', () => {
    expect([...adminLogins(env)]).toEqual(['ahmadabuadas2025', 'other-admin']);
    expect(isAdminLogin('AhmadAbuAdas2025', env)).toBe(true);
    expect(isAdminLogin('someone', env)).toBe(false);
    expect(isAdminLogin(undefined, env)).toBe(false);
  });
  it('is empty (nobody is admin) when unset', () => {
    expect(adminLogins({}).size).toBe(0);
    expect(isAdminLogin('ahmadabuadas2025', {})).toBe(false);
  });
  it('needs GitHub OAuth and a secret to sign in', () => {
    expect(authConfigured({})).toBe(false);
    expect(authConfigured({ AUTH_GITHUB_ID: 'a', AUTH_GITHUB_SECRET: 'b', AUTH_SECRET: 'c' })).toBe(
      true,
    );
  });
});

describe('redirects and links', () => {
  it('returns only to same-site paths', () => {
    expect(safeReturnPath('/ar?t=750')).toBe('/ar?t=750');
    for (const bad of [
      'https://evil.example',
      '//evil.example',
      '/' + String.fromCharCode(92) + 'evil.example',
      'en',
      '/x\r\nSet-Cookie: a=b',
      null,
    ])
      expect(safeReturnPath(bad)).toBe('/');
  });
  it('Research Lab: local default in development, http(s) only, none in production unless set', () => {
    expect(researchLabUrl({ NODE_ENV: 'development' })).toBe('http://127.0.0.1:8765/');
    expect(researchLabUrl({ NODE_ENV: 'production' })).toBeNull();
    expect(
      researchLabUrl({ NODE_ENV: 'production', RESEARCH_LAB_URL: 'https://lab.example.org' }),
    ).toBe('https://lab.example.org/');
    expect(researchLabUrl({ RESEARCH_LAB_URL: 'javascript:alert(1)' })).toBeNull();
  });
  it('error reports are on only with a token and an owner/name repository', () => {
    expect(reportsEnabled({})).toBe(false);
    expect(reportsEnabled({ ERROR_REPORTS_GITHUB_TOKEN: 't', ERROR_REPORTS_REPO: 'o/r' })).toBe(
      true,
    );
    expect(reportsEnabled({ ERROR_REPORTS_GITHUB_TOKEN: 't', ERROR_REPORTS_REPO: 'nope' })).toBe(
      false,
    );
  });
});
