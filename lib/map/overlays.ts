/**
 * Routes and cities on the world map: which overlay files ("packs") a moment needs.
 * Packs are written by scripts/data/import-overlays.mjs into public/data/overlays/.
 */
import type { Bounds } from './geoIndex';

import { OVERLAY_BASE } from '@/lib/data/cdn';

export { OVERLAY_BASE };

export type OverlayKind = 'routes' | 'cities';

/** Dataset keys used in feature props (`d`). */
export const DATASETS = {
  it: { source: 'itinere', license: 'CC BY 4.0' },
  th: { source: 'althurayya', license: 'CC BY 4.0' },
  pz: { source: 'pazout-levant-roads', license: 'CC BY 4.0' },
  pl: { source: 'pleiades', license: 'CC BY 3.0' },
  rs: { source: 'reba-urban-population', license: 'NASA SEDAC' },
} as const;
export type DatasetKey = keyof typeof DATASETS;
export const isDatasetKey = (k: unknown): k is DatasetKey =>
  typeof k === 'string' && Object.hasOwn(DATASETS, k);

export interface Pack {
  id: string;
  kind: OverlayKind;
  url: string;
  /** First and last year any feature in the file is shown. */
  s: number;
  e: number;
  minzoom: number;
  maxzoom: number;
  /** [west, south, east, north] for tiled detail files; null = whole world. */
  bbox: [number, number, number, number] | null;
  bytes: number;
  sources: string[];
  /** Years each source's features in this file cover. */
  spans?: Record<string, [number, number]>;
}

export interface OverlayManifest {
  generated: string;
  tile: number;
  packs: Pack[];
  /** Years with city population figures (only when a population dataset is imported). */
  popYears?: number[];
}

/** Place type codes (`t`) written by the importer. */
export const PLACE_TYPES = ['m', 'k', 'w', 'v', 'y', 'c', 's', 'f', 'u'] as const;
export type PlaceType = (typeof PLACE_TYPES)[number];
export const isPlaceType = (t: unknown): t is PlaceType =>
  typeof t === 'string' && (PLACE_TYPES as readonly string[]).includes(t);

/** Margin (as a share of the view) within which detail tiles load before they scroll in. */
const MARGIN = 0.25;

export function intersects(
  a: [number, number, number, number],
  b: Bounds,
  margin = MARGIN,
): boolean {
  const [w, s, e, n] = b;
  const mx = (e - w) * margin;
  const my = (n - s) * margin;
  return a[0] <= e + mx && a[2] >= w - mx && a[1] <= n + my && a[3] >= s - my;
}

/** Packs a moment needs: the layer is on, the year is in the file's range, zoom and view fit. */
export function packsFor(
  manifest: OverlayManifest,
  q: { year: number | null; zoom: number; bounds: Bounds; layers: Record<OverlayKind, boolean> },
): Pack[] {
  if (q.year === null) return [];
  const year = q.year;
  return manifest.packs.filter(
    (p) =>
      q.layers[p.kind] &&
      year >= p.s &&
      year <= p.e &&
      q.zoom >= p.minzoom &&
      q.zoom < p.maxzoom &&
      (p.bbox === null || intersects(p.bbox, q.bounds)),
  );
}

/**
 * Which population column to size cities by: the latest data year ≤ year (never
 * interpolated). Null before the first data year.
 */
export function populationYear(years: readonly number[] | undefined, year: number): number | null {
  if (!years?.length) return null;
  let best: number | null = null;
  for (const y of years) if (y <= year && (best === null || y > best)) best = y;
  return best;
}

/** Sources credited for what is on screen at `year`, in a stable order. */
export function creditedSources(packs: Pack[], year: number | null = null): string[] {
  const order = Object.values(DATASETS).map((d) => d.source as string);
  const set = new Set(
    packs.flatMap((p) =>
      p.sources.filter((s) => {
        const span = p.spans?.[s];
        return year === null || !span || (span[0] <= year && year <= span[1]);
      }),
    ),
  );
  return order.filter((s) => set.has(s));
}
