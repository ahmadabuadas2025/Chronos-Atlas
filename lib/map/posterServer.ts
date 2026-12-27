/**
 * Server side of the map pictures (lib/map/poster.ts): loads the world-zoom border file for a
 * year (from public/data/geo locally, from the data CDN when DATA_CDN_URL is set), the land
 * and, in the country view, the modern border, rivers and the polities ruling the country.
 * Small in-memory caches; every input is versioned by DATA_VERSIONS.geo.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { isCountryIso } from '@/lib/countries';
import { rulingPeriods } from '@/lib/country/logic';
import { DATA_VERSIONS, GEO_BASE } from '@/lib/data/cdn';
import { getDataSource } from '@/lib/data/static';
import { decodeFile, type EncodedFile, type PolityFeature } from './geoCodec';
import { bucketIndex, type Manifest } from './geoIndex';
import { buildMapMeta, type MapMeta } from './meta';
import generated from '@/lib/country/countries.generated.json';
import {
  PHONE_MAX_PX,
  posterCrop,
  posterPixels,
  posterSvg,
  shownAt,
  type Crop,
  type GeoShapes,
  type PosterPaint,
  type PosterVariant,
} from './poster';

const countryBbox = (iso: string) =>
  (generated as unknown as Record<string, { bbox: [number, number, number, number] } | undefined>)[
    iso
  ];

const PUBLIC = path.join(process.cwd(), 'public');

async function geoJson<T>(rel: string): Promise<T> {
  if (/^https?:/.test(GEO_BASE)) {
    const res = await fetch(`${GEO_BASE}/${rel}`);
    if (!res.ok) throw new Error(`${GEO_BASE}/${rel}: HTTP ${res.status}`);
    return (await res.json()) as T;
  }
  return JSON.parse(await readFile(path.join(PUBLIC, GEO_BASE, rel), 'utf8')) as T;
}
const publicJson = async <T>(rel: string): Promise<T> =>
  JSON.parse(await readFile(path.join(PUBLIC, rel), 'utf8')) as T;

const memo = new Map<string, Promise<unknown>>();
function once<T>(key: string, load: () => Promise<T>, max = 24): Promise<T> {
  let hit = memo.get(key) as Promise<T> | undefined;
  if (!hit) {
    hit = load();
    hit.catch(() => memo.delete(key));
    memo.set(key, hit);
    if (memo.size > max) memo.delete(memo.keys().next().value!);
  }
  return hit;
}

/** Is the border data reachable (local files built, or a CDN configured)? */
export async function posterDataAvailable(): Promise<boolean> {
  try {
    await once('manifest', () => geoJson<Manifest>('manifest.json'));
    return true;
  } catch {
    return false;
  }
}

export interface PosterRequest {
  year: number;
  focus: 'all' | 'islam' | 'prophets';
  /** Lowercase ISO alpha-3 of a deep-dive country, or null for the world view. */
  iso: string | null;
  zoom: number;
}

/** The picture as WebP (decoded off the main thread, compressed whatever serves it). */
export async function renderPosterWebp(
  req: PosterRequest,
  kind: '1x' | '2x' | 'phone',
): Promise<{ webp: Buffer; view: PosterView }> {
  const variant: PosterVariant = kind === 'phone' ? 'phone' : 'wide';
  const { svg, view, crop } = await renderPoster(req, variant);
  const [w, h] =
    kind === 'phone'
      ? posterPixels(crop, req.zoom, 2, PHONE_MAX_PX)
      : posterPixels(crop, req.zoom, kind === '2x' ? 2 : 1);
  const { default: sharp } = await import('sharp');
  const webp = await sharp(Buffer.from(svg), {
    density: (72 * w) / crop.w,
    limitInputPixels: false,
  })
    .resize(w, h, { fit: 'fill' })
    // Phones: quality 65 keeps the file near 50 kB (flat colours hide the loss at 2x).
    .webp(kind === 'phone' ? { quality: 65, effort: 6 } : { quality: 80, effort: 4 })
    .toBuffer();
  return { webp, view };
}

export interface PosterView {
  year: number | null;
  /** [polity, area km², certainty] of each polity drawn, largest first. */
  shown: [string, number, 0 | 1 | 2][];
  firstYear: number | null;
}

export async function renderPoster(
  req: PosterRequest,
  variant: PosterVariant = 'wide',
): Promise<{ svg: string; view: PosterView; crop: Crop }> {
  const manifest = await once('manifest', () => geoJson<Manifest>('manifest.json'));
  const meta = await once<MapMeta>('meta', () => buildMapMeta(getDataSource()));
  const b = bucketIndex(manifest, req.year);
  const bucket = b >= 0 ? manifest.lod0[b]! : null;
  const features: PolityFeature[] = bucket
    ? await once(`lod0/${bucket[0]}_${bucket[1]}`, async () =>
        decodeFile(await geoJson<EncodedFile>(`lod0/${bucket[0]}_${bucket[1]}.json`)),
      )
    : [];
  const year = bucket ? req.year : null;
  const shown = year === null ? [] : shownAt(features, year);
  const land = await once<GeoShapes>(`land${req.zoom < 3 ? 110 : 50}`, () =>
    publicJson(`data/base/land-${req.zoom < 3 ? 110 : 50}m.json`),
  );

  let paint: PosterPaint = { kind: 'default' };
  let crop = posterCrop(null, variant);
  let rivers: GeoShapes | null = null;
  let border: GeoShapes | null = null;
  if (req.iso && isCountryIso(req.iso)) {
    const iso = req.iso;
    const periods = (await getDataSource().getCountryPeriods(iso)).map((p) => ({
      id: p.id,
      polity: p.polity_id,
      name: { en: p.name.en, ar: p.name.ar },
      start: p.valid.start,
      end: p.valid.end,
      certainty: p.certainty,
      coverage: p.coverage,
      languages: [],
    }));
    // The same rule as the live map (components/map/WorldMap.tsx rulingKey).
    const ruling =
      year === null
        ? []
        : [
            ...new Set(
              rulingPeriods(periods, year, new Map(shown.map((p) => [p.p, p.a]))).flatMap((p) =>
                p.polity ? [p.polity] : [],
              ),
            ),
          ];
    paint = { kind: 'country', ruling };
    const c = countryBbox(iso);
    if (c) crop = posterCrop(c, variant);
    rivers = await once<GeoShapes>('rivers', () => publicJson('data/base/rivers-50m.json'));
    border = await once<GeoShapes>(`country/${iso}`, () =>
      publicJson(`data/countries/${iso}.json`),
    );
  } else if (req.focus === 'islam') paint = { kind: 'islam', muslim: meta.muslim };

  const svg = posterSvg({
    features,
    year,
    meta,
    land,
    zoom: req.zoom,
    paint,
    rivers,
    border,
    crop,
  });
  return {
    svg,
    crop,
    view: {
      year,
      shown: shown.map((p) => [p.p, Math.round(p.a), p.c]),
      firstYear: manifest.lod0[0]?.[0] ?? null,
    },
  };
}

export const POSTER_VERSION = DATA_VERSIONS.geo;
