/**
 * Map motion effects (phase 12), the pure part: what changed between two moments.
 * Areas are Cliopatria's snapshot areas in km² (feature prop `a`), so a change is a real
 * difference between two sourced borders, never an interpolation.
 */

export interface ShownPolity {
  /** Polity id. */
  p: string;
  /** Area in km². */
  a: number;
  /** Label point (Cliopatria's most-interior point). */
  lx: number | null;
  ly: number | null;
}

export interface AreaChange {
  polity: string;
  /** km²: positive = gained, negative = lost. */
  delta: number;
  kind: 'gain' | 'loss' | 'new' | 'gone';
  /** Where the change is (the label point of the larger of the two shapes). */
  lon: number | null;
  lat: number | null;
}

/** Changes smaller than this (km²) are noise from re-drawn borders, not events. */
export const MIN_CHANGE = 25_000;

/** Area changes per polity between two shown sets, largest first. */
export function areaChanges(
  prev: ReadonlyMap<string, ShownPolity>,
  next: readonly ShownPolity[],
): AreaChange[] {
  const out: AreaChange[] = [];
  const seen = new Set<string>();
  for (const n of next) {
    seen.add(n.p);
    const o = prev.get(n.p);
    const delta = n.a - (o?.a ?? 0);
    if (Math.abs(delta) < MIN_CHANGE) continue;
    const at = !o || n.a >= o.a ? n : o;
    out.push({
      polity: n.p,
      delta,
      kind: !o ? 'new' : delta > 0 ? 'gain' : 'loss',
      lon: at.lx,
      lat: at.ly,
    });
  }
  for (const [p, o] of prev)
    if (!seen.has(p) && o.a >= MIN_CHANGE)
      out.push({ polity: p, delta: -o.a, kind: 'gone', lon: o.lx, lat: o.ly });
  return out.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
}

/** Where the camera drifts during Play: the largest change that has a place, or null. */
export function driftTarget(changes: readonly AreaChange[]): AreaChange | null {
  return changes.find((c) => c.lon !== null && c.lat !== null) ?? null;
}

/**
 * Conquest waves: polities that existed before and gained area, at most `max`, largest first.
 * A wave starts at the polity's capital (from the data); without one there is no wave.
 */
export function waveCandidates(changes: readonly AreaChange[], max = 4): AreaChange[] {
  return changes.filter((c) => c.kind === 'gain').slice(0, max);
}

/**
 * Wave radius in pixels at time u in [0, 1]: eases out to `max`, with a slow ink-like wobble
 * by angle (three low harmonics, fixed per wave by `seed`).
 */
export function waveRadius(u: number, max: number, angle: number, seed: number): number {
  const e = 1 - (1 - Math.min(1, Math.max(0, u))) ** 3;
  const wobble =
    0.06 * Math.sin(3 * angle + seed) +
    0.04 * Math.sin(5 * angle + seed * 1.7) +
    0.03 * Math.sin(7 * angle + seed * 2.3);
  return max * e * (1 + wobble);
}
