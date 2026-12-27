/**
 * Vercel Web Analytics and Speed Insights run only on Vercel (`VERCEL=1`, set by the
 * platform at build and run time), so nothing is measured locally or in CI;
 * `ATLAS_ANALYTICS=0` turns both off there too.
 */
export function analyticsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.VERCEL === '1' && env.ATLAS_ANALYTICS !== '0';
}
