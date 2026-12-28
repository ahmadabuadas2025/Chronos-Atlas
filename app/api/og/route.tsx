import fs from 'node:fs/promises';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import type { NextRequest } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { routing, type Locale } from '@/i18n/routing';
import { deepDiveCountries, isCountryIso } from '@/lib/countries';
import { deepTimeLane } from '@/lib/data/timelineLane';
import { deepSvg } from '@/lib/og/deepSvg';
import { ZONE_BOUNDARY_YEARS_AGO } from '@/lib/time/types';
import generated from '@/lib/country/countries.generated.json';
import { getDataSource } from '@/lib/data/static';
import { colors } from '@/lib/design/tokens';
import { formatNumber } from '@/lib/i18n/text';
import { buildMapMeta, capitalsAt, populationAt, type MapMeta } from '@/lib/map/meta';
import { fitFrame, mapSvg } from '@/lib/og/mapSvg';
import { textBlock, type FontKey } from '@/lib/og/text';
import { formatTime } from '@/lib/time/format';
import { parseUrlState } from '@/lib/url/state';

/**
 * Open Graph images, one per page and moment: GET /api/og?locale=en&kind=world&t=632&focus=islam
 * (kind: world | country (+ iso) | deep-time | page (+ title)). 1200×630 PNG: the page's title
 * for that moment, a sourced fact or two (largest polity and world population; the polity
 * ruling the country), and a map of the land with the capitals in force (world) or the modern
 * border (country). Drawn as one SVG (text shaped by HarfBuzz into outlines, lib/og/text.ts)
 * and rasterised by resvg. Fonts: assets/og-fonts (OFL, scripts/fonts/build_digit_fonts.py).
 */
export const runtime = 'nodejs';

const W = 1200;
const H = 630;
const ROOT = process.cwd();
const read = (p: string) => fs.readFile(path.join(ROOT, p));

type Geo = { type: 'Polygon' | 'MultiPolygon'; coordinates: never };
let landP: Promise<Geo[]> | null = null;
function land() {
  landP ??= read('public/data/base/land-110m.json').then(
    (b) => (JSON.parse(b.toString()) as { geometries: Geo[] }).geometries,
  );
  return landP;
}
let metaP: Promise<MapMeta> | null = null;
const meta = () => (metaP ??= buildMapMeta(getDataSource()));

const MAP_COLORS = {
  ocean: colors.ocean,
  land: colors.land,
  coast: colors.gold,
  outline: colors.parchment,
  point: colors.gold,
  ring: colors.goldBright,
};

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const locale: Locale =
    routing.locales.find((l) => l === q.get('locale')) ?? routing.defaultLocale;
  const kind = q.get('kind') ?? 'world';
  const state = parseUrlState(q);
  const ar = locale === 'ar';
  const t = await getTranslations({ locale, namespace: 'seo' });
  const app = await getTranslations({ locale, namespace: 'app' });
  const time = formatTime(state.time, locale, { hijri: state.focus === 'islam' });
  const year = state.time.kind === 'year' ? state.time.year : null;
  const ds = getDataSource();

  let eyebrow = app('name');
  let title = q.get('title')?.slice(0, 80) || app('name');
  const facts: string[] = [];
  let map: string | null = null;
  const mapW = 640;

  if (kind === 'world' || (kind === 'country' && !isCountryIso(q.get('iso') ?? ''))) {
    eyebrow = t('ogKind.world');
    title = t('worldTitle', { time });
    if (year !== null) {
      const world = await ds.getWorldAt(state.time);
      const m = await meta();
      const top = world.polities[0];
      if (top) facts.push(`${t('ogLargest')}: ${(ar && top.polity.name.ar) || top.polity.name.en}`);
      const pop = populationAt(m.population, year);
      if (pop)
        facts.push(
          `${t('ogPopulation')}: ${t('ogPopulationValue', { n: formatNumber(Math.round(pop[1] / 1e6), locale) })}`,
        );
      const points = world.polities.slice(0, 40).flatMap((p, i) => {
        const tuple = m.polities[p.polity.id];
        return tuple
          ? capitalsAt(tuple, year).map((c) => ({
              lon: c[2],
              lat: c[3],
              r: i < 8 ? 6 : 4,
              strong: i < 8,
            }))
          : [];
      });
      map = mapSvg({
        frame: fitFrame([-170, -50, 180, 75], mapW, H, 0),
        land: await land(),
        points,
        colors: MAP_COLORS,
      });
    } else {
      map = mapSvg({
        frame: fitFrame([-170, -50, 180, 75], mapW, H, 0),
        land: await land(),
        colors: MAP_COLORS,
      });
    }
  } else if (kind === 'country') {
    const iso = q.get('iso')!;
    const name = deepDiveCountries[iso as keyof typeof deepDiveCountries][locale];
    eyebrow = t('ogKind.country');
    title = t('countryTitle', { country: name, time });
    const at = await ds.getCountryAt(iso, state.time);
    if (at.polity)
      facts.push(`${t('ogRuling')}: ${(ar && at.polity.name.ar) || at.polity.name.en}`);
    const geo = (
      generated as unknown as Record<
        string,
        { bbox: [number, number, number, number]; capital: { lon: number; lat: number } }
      >
    )[iso]!;
    const border = JSON.parse((await read(`public/data/countries/${iso}.json`)).toString()) as {
      features: { geometry: Geo }[];
    };
    map = mapSvg({
      frame: fitFrame(geo.bbox, mapW, H, 0.45),
      land: await land(),
      outline: border.features.map((f) => f.geometry),
      points: [{ lon: geo.capital.lon, lat: geo.capital.lat, r: 7, strong: true }],
      colors: MAP_COLORS,
    });
  } else if (kind === 'deep-time') {
    eyebrow = t('ogKind.deepTime');
    title = t('deepTimeTitle', { time });
    const events = await ds.getDeepTimeEvents();
    const lane = deepTimeLane(events, []);
    map = deepSvg({
      width: mapW,
      height: H,
      eras: lane.eras.map((e) => ({ from: e.from, to: e.to, color: colors[e.color] })),
      events: lane.markers.map((m) => m.start.value),
      yearsAgo: state.time.kind === 'ago' ? state.time.yearsAgo : ZONE_BOUNDARY_YEARS_AGO,
      rtl: ar,
      colors: {
        panel: colors.panel,
        line: colors.bronze,
        dot: colors.parchmentMuted,
        moment: colors.goldBright,
        momentLine: colors.gold,
      },
    });
  }

  // Layout: text column at the start side, map at the end side (mirrored in Arabic).
  const display: FontKey = ar ? 'reemkufi' : 'cinzel';
  const body: FontKey = ar ? 'amiri' : 'cormorant';
  const textW = (map ? W - mapW : W) - 112;
  const textX = map && ar ? mapW + 56 : 56;
  const blocks = [
    await textBlock(
      ar ? eyebrow : eyebrow.toUpperCase(),
      {
        font: display,
        size: 24,
        color: colors.gold,
        lineHeight: 1.6,
        letterSpacing: ar ? 0 : 4,
      },
      { x: textX, y: 0, width: textW, rtl: ar },
    ),
    await textBlock(
      title,
      {
        font: display,
        size: title.length > 28 ? 44 : 54,
        color: colors.goldBright,
        lineHeight: ar ? 1.6 : 1.2,
      },
      { x: textX, y: 0, width: textW, rtl: ar, maxLines: 3 },
    ),
    ...(await Promise.all(
      facts.map((f) =>
        textBlock(
          f,
          { font: body, size: 30, color: colors.parchment, lineHeight: ar ? 1.8 : 1.35 },
          {
            x: textX,
            y: 0,
            width: textW,
            rtl: ar,
            maxLines: 2,
          },
        ),
      ),
    )),
    await textBlock(
      app('tagline'),
      {
        font: body,
        size: 22,
        color: colors.parchmentMuted,
        lineHeight: ar ? 1.8 : 1.4,
      },
      { x: textX, y: 0, width: textW, rtl: ar, maxLines: 2 },
    ),
  ];
  // Vertically centred column, 16px between blocks: re-lay each block at its y.
  const gap = 16;
  const total = blocks.reduce((s, b) => s + b.height, 0) + gap * (blocks.length - 1);
  let y = Math.max(40, (H - total) / 2);
  const texts: string[] = [];
  for (const b of blocks) {
    texts.push(`<g transform="translate(0 ${y.toFixed(1)})">${b.svg}</g>`);
    y += b.height + gap;
  }
  const mapX = ar ? 0 : W - mapW;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<rect width="${W}" height="${H}" fill="${colors.obsidian}"/>` +
    (map ? map.replace('<svg ', `<svg x="${mapX}" y="0" `) : '') +
    texts.join('') +
    `<rect y="${H - 6}" width="${W}" height="6" fill="${colors.gold}"/>` +
    `</svg>`;
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: W } }).render().asPng();
  return new Response(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
      // Netlify's CDN: one render shared by every edge node (durable), a week.
      'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=604800, stale-while-revalidate=86400',
    },
  });
}
