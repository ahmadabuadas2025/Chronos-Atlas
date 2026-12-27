/**
 * The site's absolute origin, for canonical links, hreflang, the sitemap and OG images:
 * NEXT_PUBLIC_SITE_URL when set; on Vercel the production domain (production) or the
 * deployment's own URL (previews); locally http://localhost:3000.
 */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, '');
  const host =
    process.env.VERCEL_ENV === 'production'
      ? (process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL)
      : process.env.VERCEL_URL;
  return host ? `https://${host}` : 'http://localhost:3000';
}
