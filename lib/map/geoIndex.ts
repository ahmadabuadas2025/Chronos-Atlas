/**
 * What to load for a moment and a view: pure functions over manifest.json and the century
 * indexes written by scripts/data/build-geo.mjs.
 */

export interface Manifest {
  version: number;
  inputs: string;
  source: { id: string; version: string; license: string };
  lods: { lod: number; minzoom: number; scale: number }[];
  /** [from, to, bytes] per world-zoom time bucket, in order. */
  lod0: [number, number, number][];
}

/** [id, polity, start, end, minX, minY, maxX, maxY, bytes] */
export type IndexEntry = [string, string, number, number, number, number, number, number, number];

export type Bounds = [west: number, south: number, east: number, north: number];

import { GEO_BASE } from '@/lib/data/cdn';

export { GEO_BASE };

export function lodForZoom(manifest: Manifest, zoom: number): number {
  let lod = 0;
  for (const l of manifest.lods) if (zoom >= l.minzoom) lod = l.lod;
  return lod;
}

/** Index of the world-zoom bucket covering `year`, or -1 (no polities in the data). */
export function bucketIndex(manifest: Manifest, year: number): number {
  return manifest.lod0.findIndex(([from, to]) => from <= year && year <= to);
}

export const bucketUrl = (b: [number, number, number]) => `${GEO_BASE}/lod0/${b[0]}_${b[1]}.json`;

/** The bucket to prefetch next in the play direction. */
export function neighbourBucket(manifest: Manifest, index: number, direction: 1 | -1): number {
  const n = index + direction;
  return n >= 0 && n < manifest.lod0.length ? n : -1;
}

/** Century chunk holding a year (calendar years; matches the build script). */
export const centuryOf = (year: number) => Math.floor(year / 100);
/**
 * Whether a century has detail index files: only within the years the border data covers
 * (the lod0 buckets, 3400 BCE … 2024). Asking outside them only fetched 404s.
 */
export function hasIndex(manifest: Manifest, century: number): boolean {
  const first = manifest.lod0[0];
  const last = manifest.lod0[manifest.lod0.length - 1];
  return !!first && !!last && centuryOf(first[0]) <= century && century <= centuryOf(last[1]);
}
export const indexUrl = (lod: number, century: number) =>
  `${GEO_BASE}/lod${lod}/index/${century}.json`;
export const snapshotUrl = (lod: number, id: string) => `${GEO_BASE}/lod${lod}/${id}.json`;

function intersects(e: IndexEntry, b: Bounds): boolean {
  const [w, s, east, n] = b;
  // A view that crosses the antimeridian is split by the caller; here w <= east.
  return e[6] >= w && e[4] <= east && e[7] >= s && e[5] <= n;
}

/** Snapshots in force at `year` whose bounding box meets the view. */
export function snapshotsAt(
  entries: readonly IndexEntry[],
  year: number,
  view: Bounds,
): IndexEntry[] {
  const seen = new Set<string>();
  return entries.filter((e) => {
    if (seen.has(e[0]) || e[2] > year || e[3] < year || !intersects(e, view)) return false;
    seen.add(e[0]);
    return true;
  });
}

/** The next year after `year` at which the set of snapshots changes (for prefetching). */
export function nextChange(
  entries: readonly IndexEntry[],
  year: number,
  direction: 1 | -1,
): number | null {
  let best: number | null = null;
  for (const e of entries) {
    const c =
      direction === 1
        ? e[2] > year
          ? e[2]
          : e[3] >= year
            ? e[3] + 1
            : null
        : e[3] < year
          ? e[3]
          : e[2] <= year
            ? e[2] - 1
            : null;
    if (c === null) continue;
    if (best === null || (direction === 1 ? c < best : c > best)) best = c;
  }
  return best;
}
