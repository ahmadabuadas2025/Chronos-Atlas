import { analyticsEnabled } from '@/lib/monitoring/analytics';

/**
 * Vercel Web Analytics and Speed Insights, as the plain scripts Vercel serves from the
 * deployment itself (/_vercel/insights, /_vercel/speed-insights; no npm package: the
 * @vercel/analytics and @vercel/speed-insights packages declare an optional SvelteKit peer
 * that npm cannot resolve next to this project's Vitest). When: lib/monitoring/analytics.ts.
 * Both are cookieless; enable them in the Vercel project (Analytics, Speed Insights) first.
 */
export function VercelInsights() {
  if (!analyticsEnabled()) return null;
  return (
    <>
      <script
        // The documented queue stubs, so calls made before the scripts load are kept.
        dangerouslySetInnerHTML={{
          __html:
            'window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)};' +
            'window.si=window.si||function(){(window.siq=window.siq||[]).push(arguments)};',
        }}
      />
      <script defer src="/_vercel/insights/script.js" />
      <script defer src="/_vercel/speed-insights/script.js" />
    </>
  );
}
