/**
 * Page-view analytics: Plausible (cookieless, no consent banner), only when PLAUSIBLE_DOMAIN
 * is set (the site's domain as registered in Plausible). Read per request by the layout, so it
 * can be turned on in Netlify's UI without a rebuild; unset (local, CI) nothing loads.
 * ATLAS_ANALYTICS=0 turns it off. PLAUSIBLE_SCRIPT_URL points at a self-hosted Plausible or
 * another script variant (https only). Netlify Analytics (server logs) needs nothing here.
 */
export interface AnalyticsConfig {
  domain: string;
  src: string;
}

export function analyticsConfig(
  env: Record<string, string | undefined> = process.env,
): AnalyticsConfig | null {
  if (env.ATLAS_ANALYTICS === '0') return null;
  const domain = env.PLAUSIBLE_DOMAIN?.trim() ?? '';
  // One or more host names, comma-separated (Plausible's data-domain format).
  if (!/^[a-z0-9.-]+(,[a-z0-9.-]+)*$/i.test(domain)) return null;
  const src = env.PLAUSIBLE_SCRIPT_URL?.trim() || 'https://plausible.io/js/script.js';
  try {
    if (new URL(src).protocol !== 'https:') return null;
  } catch {
    return null;
  }
  return { domain, src };
}
