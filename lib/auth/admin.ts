/**
 * Who is an admin: GitHub logins in ADMIN_GITHUB_LOGINS (comma-separated, case-insensitive).
 * Unset or empty = nobody (fail closed). Checked on every request, so removing a login from the
 * list takes effect at once, even for a session that is still open. Pure (tested).
 */
export function adminLogins(env: Record<string, string | undefined> = process.env): Set<string> {
  return new Set(
    (env.ADMIN_GITHUB_LOGINS ?? '')
      .split(',')
      .map((l) => l.trim().toLowerCase())
      .filter((l) => /^[a-z0-9](?:[a-z0-9-]{0,38})$/.test(l)),
  );
}

export function isAdminLogin(
  login: unknown,
  env: Record<string, string | undefined> = process.env,
): boolean {
  return typeof login === 'string' && adminLogins(env).has(login.toLowerCase());
}

/** Sign-in works only when GitHub OAuth and a secret are configured. */
export function authConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return !!(
    env.AUTH_GITHUB_ID &&
    env.AUTH_GITHUB_SECRET &&
    (env.AUTH_SECRET || env.NEXTAUTH_SECRET)
  );
}

/**
 * Not a security boundary: a readable cookie that tells the browser it is worth asking
 * /api/admin/me (so visitors make no request at all). The server checks the session every time.
 */
export const ADMIN_HINT_COOKIE = 'chronos-admin';

/** A same-site path to return to after signing in or out (no open redirects). */
export function safeReturnPath(to: string | null | undefined): string {
  // Not "//host" or "/\host" (browsers read both as another site), no header-splitting characters.
  if (!to || !to.startsWith('/') || /^\/[/\\]/.test(to) || /[\r\n]/.test(to)) return '/';
  return to;
}

/** The Research Lab (chronos-research-crew), only http(s). */
export function researchLabUrl(
  env: Record<string, string | undefined> = process.env,
): string | null {
  const u = env.RESEARCH_LAB_URL ?? (env.NODE_ENV === 'production' ? '' : 'http://127.0.0.1:8765');
  try {
    const p = new URL(u);
    return p.protocol === 'https:' || p.protocol === 'http:' ? p.toString() : null;
  } catch {
    return null;
  }
}
