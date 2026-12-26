/**
 * Shape morphing between two snapshots of one polity, for the simple case: compare the
 * largest outer ring of each, resample both to the same number of points, align their start
 * points, and interpolate. Anything else cross-fades (see canMorph).
 */

export type Ring = number[][];

const area = (r: Ring) => {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++)
    a += (r[j]![0]! + r[i]![0]!) * (r[j]![1]! - r[i]![1]!);
  return a / 2;
};

/** Largest outer ring of a MultiPolygon, or null. */
export function mainRing(coords: number[][][][]): Ring | null {
  let best: Ring | null = null;
  let bestA = 0;
  for (const poly of coords) {
    const r = poly[0];
    if (!r) continue;
    const a = Math.abs(area(r));
    if (a > bestA) {
      bestA = a;
      best = r;
    }
  }
  return best;
}

/**
 * Morph only when it reads as one shape changing: each geometry is essentially one polygon
 * (its main ring holds ≥ 85% of its area) and the two overlap in extent.
 */
export function canMorph(a: number[][][][], b: number[][][][]): boolean {
  const share = (c: number[][][][]) => {
    const main = mainRing(c);
    const total = c.reduce((s, p) => s + Math.abs(area(p[0] ?? [])), 0);
    return main && total > 0 ? Math.abs(area(main)) / total : 0;
  };
  if (share(a) < 0.85 || share(b) < 0.85) return false;
  const bb = (r: Ring) =>
    r.reduce(
      (m, [x, y]) => [
        Math.min(m[0]!, x!),
        Math.min(m[1]!, y!),
        Math.max(m[2]!, x!),
        Math.max(m[3]!, y!),
      ],
      [Infinity, Infinity, -Infinity, -Infinity],
    );
  const [ra, rb] = [mainRing(a)!, mainRing(b)!];
  const [x0, y0, x1, y1] = bb(ra);
  const [u0, v0, u1, v1] = bb(rb);
  return x1! >= u0! && u1! >= x0! && y1! >= v0! && v1! >= y0!;
}

/** n points evenly spaced along the ring's perimeter, counter-clockwise. */
export function resample(ring: Ring, n: number): Ring {
  const r = area(ring) < 0 ? [...ring].reverse() : ring;
  const seg: number[] = [];
  let total = 0;
  for (let i = 1; i < r.length; i++) {
    const d = Math.hypot(r[i]![0]! - r[i - 1]![0]!, r[i]![1]! - r[i - 1]![1]!);
    seg.push(d);
    total += d;
  }
  const out: Ring = [];
  let i = 0;
  let acc = 0;
  for (let k = 0; k < n; k++) {
    const target = (k / n) * total;
    while (i < seg.length - 1 && acc + seg[i]! < target) acc += seg[i++]!;
    const t = seg[i]! > 0 ? (target - acc) / seg[i]! : 0;
    const [x0, y0] = r[i]!;
    const [x1, y1] = r[i + 1]!;
    out.push([x0! + (x1! - x0!) * t, y0! + (y1! - y0!) * t]);
  }
  return out;
}

/** Rotate b so its points pair best with a (fewest total squared distances). */
export function align(a: Ring, b: Ring): Ring {
  const n = a.length;
  let bestShift = 0;
  let best = Infinity;
  const step = Math.max(1, Math.floor(n / 64));
  for (let s = 0; s < n; s += step) {
    let d = 0;
    for (let k = 0; k < n; k += step) {
      const p = a[k]!;
      const q = b[(k + s) % n]!;
      d += (p[0]! - q[0]!) ** 2 + (p[1]! - q[1]!) ** 2;
    }
    if (d < best) {
      best = d;
      bestShift = s;
    }
  }
  return a.map((_, k) => b[(k + bestShift) % n]!);
}

export interface Morph {
  at: (t: number) => number[][][][];
}

/** Interpolator from geometry a to b (call canMorph first). t in [0, 1]. */
export function morph(a: number[][][][], b: number[][][][], n = 160): Morph {
  const ra = resample(mainRing(a)!, n);
  const rb = align(ra, resample(mainRing(b)!, n));
  return {
    at: (t) => {
      const ring = ra.map(([x, y], k) => [x! + (rb[k]![0]! - x!) * t, y! + (rb[k]![1]! - y!) * t]);
      ring.push([ring[0]![0]!, ring[0]![1]!]);
      return [[ring]];
    },
  };
}

/** Centre of mass of a ring (falls back to the mean of its points). */
export function centroid(ring: Ring): [number, number] {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x0, y0] = ring[j]!;
    const [x1, y1] = ring[i]!;
    const c = x0! * y1! - x1! * y0!;
    a += c;
    cx += (x0! + x1!) * c;
    cy += (y0! + y1!) * c;
  }
  if (Math.abs(a) < 1e-12) {
    const n = ring.length || 1;
    return [ring.reduce((s, p) => s + p[0]!, 0) / n, ring.reduce((s, p) => s + p[1]!, 0) / n];
  }
  return [cx / (3 * a), cy / (3 * a)];
}

/** One part of a planned morph: start and end rings, flat [x0, y0, x1, y1, …], same length. */
export type MorphPart = [Float64Array, Float64Array];

/**
 * A morph from a build-time plan (scripts/data/morph-match.mjs): pairs of part indexes,
 * -1 = no partner (the part grows from, or shrinks to, its own centre). Each part gets
 * points in proportion to its size, `points` for a part as large as the whole shape.
 * Returns null if the plan does not fit the geometries (stale file).
 */
export function planMorph(
  a: number[][][][],
  b: number[][][][],
  plan: readonly number[],
  points: number,
): MorphPart[] | null {
  const outer = (c: number[][][][], i: number) => c[i]?.[0];
  const total = (c: number[][][][]) => c.reduce((s, p) => s + Math.abs(area(p[0] ?? [])), 0) || 1;
  const [ta, tb] = [total(a), total(b)];
  const parts: MorphPart[] = [];
  for (let k = 0; k < plan.length; k += 2) {
    const ia = plan[k]!;
    const ib = plan[k + 1]!;
    const ra = ia >= 0 ? outer(a, ia) : null;
    const rb = ib >= 0 ? outer(b, ib) : null;
    if ((ia >= 0 && !ra) || (ib >= 0 && !rb) || (!ra && !rb)) return null;
    const share = Math.max(ra ? Math.abs(area(ra)) / ta : 0, rb ? Math.abs(area(rb)) / tb : 0);
    const n = Math.max(12, Math.min(points, Math.round(points * Math.sqrt(share))));
    const sa = ra ? resample(ra, n) : null;
    const sb = rb ? resample(rb, n) : null;
    const from = sa ?? Array.from({ length: n }, () => centroid(rb!));
    const to = sb ? (sa ? align(sa, sb) : sb) : Array.from({ length: n }, () => centroid(ra!));
    parts.push([Float64Array.from(from.flat()), Float64Array.from(to.flat())]);
  }
  return parts;
}
