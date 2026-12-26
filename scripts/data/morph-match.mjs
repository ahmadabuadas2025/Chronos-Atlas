/**
 * Build-time morph plans (phase 12). For two consecutive snapshots of one polity, pair the
 * parts (polygons) of the first with the parts of the second, so the map can morph each part
 * into its partner instead of cross-fading the whole shape. A part with no partner grows from
 * (or shrinks to) its own centre. Only "simple" changes get a plan: few parts, and every
 * pairing overlaps in extent; anything else cross-fades as before.
 *
 * Input: encoded geometry (scripts/data/build-geo.mjs `encodeGeometry`: polygons of
 * delta-encoded rings, the outer ring first). Output: a flat list [ia, ib, ia, ib, …] with
 * -1 for "no partner", or null.
 */

/** Most parts on either side for a plan (each part costs one ring per frame). */
export const MAX_PARTS = 12;
/** Parts smaller than this share of the snapshot's area are dropped from the plan's count. */
const TINY = 0.002;

/** Outer ring of each encoded polygon, as [x, y] pairs (units do not matter here). */
export function outerRings(/** @type {number[][][]} */ encoded) {
  return encoded.map((poly) => {
    const flat = poly[0] ?? [];
    const out = [];
    let x = 0;
    let y = 0;
    for (let k = 0; k < flat.length; k += 2) {
      x += /** @type {number} */ (flat[k]);
      y += /** @type {number} */ (flat[k + 1]);
      out.push([x, y]);
    }
    return out;
  });
}

function stats(/** @type {number[][]} */ ring) {
  let a = 0;
  let cx = 0;
  let cy = 0;
  let b = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x0, y0] = /** @type {number[]} */ (ring[j]);
    const [x1, y1] = /** @type {number[]} */ (ring[i]);
    const c = x0 * y1 - x1 * y0;
    a += c;
    cx += (x0 + x1) * c;
    cy += (y0 + y1) * c;
    b = [Math.min(b[0], x1), Math.min(b[1], y1), Math.max(b[2], x1), Math.max(b[3], y1)];
  }
  a /= 2;
  return {
    area: Math.abs(a),
    cx: a ? cx / (6 * a) : (b[0] + b[2]) / 2,
    cy: a ? cy / (6 * a) : (b[1] + b[3]) / 2,
    bbox: b,
  };
}

/** Overlap of two boxes as a share of the smaller one (0 = apart). */
function overlap(/** @type {number[]} */ a, /** @type {number[]} */ b) {
  const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]);
  const h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]);
  if (w < 0 || h < 0) return 0;
  const area = (/** @type {number[]} */ r) => Math.max(1e-9, (r[2] - r[0]) * (r[3] - r[1]));
  return (w * h || 1e-9) / Math.min(area(a), area(b));
}

/**
 * Pair the parts of two encoded geometries, or null when the change is not simple.
 * Greedy, largest parts first: a part takes the unpaired partner whose box overlaps it most.
 */
export function matchParts(/** @type {number[][][]} */ a, /** @type {number[][][]} */ b) {
  const sa = outerRings(a).map(stats);
  const sb = outerRings(b).map(stats);
  const total = (/** @type {{area: number}[]} */ s) => s.reduce((n, p) => n + p.area, 0) || 1;
  const [ta, tb] = [total(sa), total(sb)];
  const count = (/** @type {{area: number}[]} */ s, /** @type {number} */ t) =>
    s.filter((p) => p.area / t >= TINY).length;
  if (!sa.length || !sb.length) return null;
  if (count(sa, ta) > MAX_PARTS || count(sb, tb) > MAX_PARTS) return null;
  if (sa.length > MAX_PARTS * 3 || sb.length > MAX_PARTS * 3) return null;

  const order = sa.map((_, i) => i).sort((i, j) => sa[j].area - sa[i].area);
  const taken = new Set();
  /** @type {number[]} */
  const out = [];
  for (const i of order) {
    let best = -1;
    let score = 0;
    sb.forEach((q, j) => {
      if (taken.has(j)) return;
      const s = overlap(sa[i].bbox, q.bbox);
      if (s > score) {
        score = s;
        best = j;
      }
    });
    if (best >= 0) taken.add(best);
    out.push(i, best);
  }
  sb.forEach((_, j) => {
    if (!taken.has(j)) out.push(-1, j);
  });
  // The largest part of each side must have found a partner, or it is not one shape changing.
  const big = (/** @type {{area: number}[]} */ s) =>
    s.reduce((m, p, i) => (p.area > /** @type {any} */ (s[m]).area ? i : m), 0);
  const [ba, bb] = [big(sa), big(sb)];
  let bigA = false;
  let bigB = false;
  for (let k = 0; k < out.length; k += 2) {
    if (out[k] === ba && out[k + 1] !== -1) bigA = true;
    if (out[k + 1] === bb && out[k] !== -1) bigB = true;
  }
  return bigA && bigB ? out : null;
}

/**
 * Consecutive snapshots of each polity: the second starts the year after the first ends.
 * `next` maps a year to the following one (no year 0).
 */
export function consecutivePairs(
  /** @type {{ id: string; polity: string; s: number; e: number }[]} */ feats,
  /** @type {(y: number) => number} */ next,
) {
  /** @type {Map<string, typeof feats>} */
  const by = new Map();
  for (const f of feats) (by.get(f.polity) ?? by.set(f.polity, []).get(f.polity))?.push(f);
  /** @type {[string, string][]} */
  const pairs = [];
  for (const list of by.values()) {
    const starts = new Map(list.map((f) => [f.s, f]));
    for (const f of list) {
      const g = starts.get(next(f.e));
      if (g) pairs.push([f.id, g.id]);
    }
  }
  return pairs;
}
