import { DEPLOY_URL } from '@/lib/deploy';

/**
 * The site's absolute origin, for canonical links, hreflang, the sitemap and OG images:
 * NEXT_PUBLIC_SITE_URL when set; on Netlify the site's main URL (production) or the Deploy
 * Preview's own URL (baked in at build, lib/deploy.ts); locally http://localhost:3000.
 */
export function siteUrl(): string {
  const origin = process.env.NEXT_PUBLIC_SITE_URL || DEPLOY_URL || 'http://localhost:3000';
  return origin.replace(/\/+$/, '');
}
