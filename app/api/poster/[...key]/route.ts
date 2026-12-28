import { getDataSource } from '@/lib/data/static';
import { isCountryIso } from '@/lib/countries';
import {
  posterDataAvailable,
  POSTER_VERSION,
  renderPoster,
  renderPosterWebp,
} from '@/lib/map/posterServer';
import { POSTER_KINDS, posterUrl, parsePosterKey } from '@/lib/map/posterUrl';
import { posterZoom, WORLD_CAMERA } from '@/lib/map/poster';
import { keyMoments } from '@/lib/seo/moments';

/**
 * Map pictures (lib/map/poster.ts) shown until MapLibre loads. The world view at the
 * sitemap's key moments is rendered at build (generateStaticParams, when the border data is
 * reachable then); any other moment, focus or country on its first request, then kept.
 * URLs carry the data version, so responses are immutable.
 */
export const dynamic = 'force-static';
export const dynamicParams = true;

export async function generateStaticParams(): Promise<{ key: string[] }[]> {
  if (!(await posterDataAvailable())) return [];
  const { events } = await getDataSource().getChronicle();
  const zoom = posterZoom(WORLD_CAMERA.zoom);
  return keyMoments(events)
    .flatMap((t) => (t.kind === 'year' ? [t.year] : []))
    .flatMap((year) =>
      POSTER_KINDS.map((kind) => ({
        key: posterUrl(year, 'all', null, zoom, kind).split('/').slice(3),
      })),
    );
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ key: string[] }> },
): Promise<Response> {
  const key = parsePosterKey((await params).key);
  if (!key || (key.iso && !isCountryIso(key.iso)))
    return new Response('Not found', { status: 404 });
  // An old data version: redirect to the current one (never cached).
  if (key.version !== POSTER_VERSION)
    return new Response(null, {
      status: 307,
      headers: {
        Location: posterUrl(key.year, key.focus, key.iso, key.zoom, key.kind),
        'Cache-Control': 'no-store',
      },
    });
  const req = { year: key.year, focus: key.focus, iso: key.iso, zoom: key.zoom };
  const cache = 'public, max-age=31536000, immutable';
  // Netlify's CDN caches function responses only when told to: `durable` shares one render
  // across every edge node (the URL carries the data version, so a year is safe).
  const cdn = 'public, durable, max-age=31536000, immutable';
  if (key.kind === 'json') {
    const { view } = await renderPoster(req);
    return Response.json(view, {
      headers: { 'Cache-Control': cache, 'Netlify-CDN-Cache-Control': cdn },
    });
  }
  const { webp } = await renderPosterWebp(req, key.kind);
  return new Response(new Uint8Array(webp), {
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': cache,
      'Netlify-CDN-Cache-Control': cdn,
    },
  });
}
