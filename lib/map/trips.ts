/**
 * Travellers on the roads (phase 12), the pure part. Trips follow the sourced road lines only
 * (the overview route packs: Itiner-e, Pažout's Bilād al-Šām roads, al-Ṯurayyā when enabled);
 * they are a picture of movement on those roads, not a record of any journey.
 *
 * Each line of length ≥ `minLength` (degrees) carries 1–3 travellers spaced along a loop of
 * `loop` seconds, alternating direction. Timestamps are seconds within the loop; a trip that
 * runs past the end of the loop is repeated one loop earlier so it wraps without a gap.
 */

export interface Trip {
  path: [number, number][];
  timestamps: number[];
}

export interface TripOptions {
  /** Degrees per second. */
  speed: number;
  /** Seconds before the pattern repeats. */
  loop: number;
  /** Shortest line that gets a traveller, in degrees. */
  minLength: number;
  /** Most travellers in all (longest lines first). */
  maxTrips: number;
}

export const TRIP_DEFAULTS: TripOptions = { speed: 1.2, loop: 30, minLength: 1.5, maxTrips: 360 };

const length = (line: readonly number[][]) => {
  let d = 0;
  for (let i = 1; i < line.length; i++)
    d += Math.hypot(line[i]![0]! - line[i - 1]![0]!, line[i]![1]! - line[i - 1]![1]!);
  return d;
};

export function buildTrips(lines: readonly number[][][], o: TripOptions = TRIP_DEFAULTS): Trip[] {
  const ranked = lines
    .map((l) => ({ l, d: length(l) }))
    .filter((x) => x.l.length >= 2 && x.d >= o.minLength)
    .sort((a, b) => b.d - a.d);
  const trips: Trip[] = [];
  let line = 0;
  for (const { l, d } of ranked) {
    const k = Math.max(1, Math.min(3, Math.floor(d / 8)));
    for (let j = 0; j < k; j++) {
      if (trips.length >= o.maxTrips) return trips;
      const pts = (j % 2 ? [...l].reverse() : l).map((p) => [p[0]!, p[1]!] as [number, number]);
      // Spread start times by line and by traveller (golden-ratio steps avoid convoys).
      const offset = ((((line * 0.618 + j / k) % 1) + 1) % 1) * o.loop;
      const ts: number[] = [offset];
      for (let i = 1; i < pts.length; i++)
        ts.push(
          ts[i - 1]! +
            Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]) / o.speed,
        );
      trips.push({ path: pts, timestamps: ts });
      if (ts.at(-1)! > o.loop) trips.push({ path: pts, timestamps: ts.map((t) => t - o.loop) });
    }
    line++;
  }
  return trips;
}

/** The parts of the route features that are in force in `year` (feature props s/e). */
export function linesAt(
  features: readonly {
    properties: { s: number; e: number };
    geometry: { type: string; coordinates: unknown };
  }[],
  year: number,
): number[][][] {
  const out: number[][][] = [];
  for (const f of features) {
    if (f.properties.s > year || f.properties.e < year) continue;
    if (f.geometry.type === 'LineString') out.push(f.geometry.coordinates as number[][]);
    else if (f.geometry.type === 'MultiLineString')
      out.push(...(f.geometry.coordinates as number[][][]));
  }
  return out;
}
