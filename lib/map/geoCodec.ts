/**
 * Decoder for the "cgeo" border files written by scripts/data/build-geo.mjs: quantized,
 * delta-encoded rings (closing point dropped). Runs in the map's web worker.
 */

/** One encoded snapshot, as stored. */
export interface EncodedFeature {
  /** Snapshot id */
  i: string;
  /** Polity id */
  p: string;
  /** First and last calendar year (no year 0) */
  s: number;
  e: number;
  /** Certainty: 0 low, 1 medium, 2 high */
  c: 0 | 1 | 2;
  /** Area in km² (Cliopatria) */
  a: number;
  /** Label point [lon, lat] */
  l: [number, number] | null;
  /** Polygons → rings → flat delta-encoded integer pairs */
  g: number[][][];
}

export interface EncodedFile {
  v: number;
  /** Quantization scale (units per degree) */
  q: number;
  f: EncodedFeature[];
}

export interface PolityProps {
  id: string;
  p: string;
  s: number;
  e: number;
  c: 0 | 1 | 2;
  a: number;
  lx: number | null;
  ly: number | null;
}

export interface PolityFeature {
  type: 'Feature';
  id: string;
  properties: PolityProps;
  geometry: { type: 'MultiPolygon'; coordinates: number[][][][] };
}

export function decodeRing(flat: readonly number[], scale: number): number[][] {
  const out: number[][] = [];
  let x = 0;
  let y = 0;
  for (let k = 0; k + 1 < flat.length; k += 2) {
    x += flat[k]!;
    y += flat[k + 1]!;
    out.push([x / scale, y / scale]);
  }
  if (out.length) out.push([out[0]![0]!, out[0]![1]!]);
  return out;
}

export function decodeFeature(f: EncodedFeature, scale: number): PolityFeature {
  return {
    type: 'Feature',
    id: f.i,
    properties: {
      id: f.i,
      p: f.p,
      s: f.s,
      e: f.e,
      c: f.c,
      a: f.a,
      lx: f.l?.[0] ?? null,
      ly: f.l?.[1] ?? null,
    },
    geometry: {
      type: 'MultiPolygon',
      coordinates: f.g.map((poly) => poly.map((r) => decodeRing(r, scale))),
    },
  };
}

export function decodeFile(file: EncodedFile): PolityFeature[] {
  if (file.v !== 1) throw new Error(`unsupported border file version ${file.v}`);
  return file.f.map((f) => decodeFeature(f, file.q));
}
