import { describe, expect, it } from 'vitest';
// Build-time morph plans (plain JS module shared with scripts/data/build-geo.mjs).
import { consecutivePairs, matchParts, outerRings } from '../../scripts/data/morph-match.mjs';
import { planMorph } from './morph';
import { areaChanges, driftTarget, waveCandidates, waveRadius, type ShownPolity } from './motionFx';
import { buildTrips, linesAt } from './trips';

/** An encoded square polygon (delta-encoded, as build-geo writes it). */
const enc = (x: number, y: number, s: number) => [[[x, y, s, 0, 0, s, -s, 0]]];
const sq = (x: number, y: number, s: number) => [
  [
    [x, y],
    [x + s, y],
    [x + s, y + s],
    [x, y + s],
    [x, y],
  ],
];

describe('morph plans (build time)', () => {
  it('decodes outer rings', () => {
    expect(outerRings(enc(1, 2, 3))).toEqual([
      [
        [1, 2],
        [4, 2],
        [4, 5],
        [1, 5],
      ],
    ]);
  });

  it('pairs overlapping parts, and lets a new island grow from nothing', () => {
    const a = [...enc(0, 0, 10)];
    const b = [...enc(1, 1, 10), ...enc(40, 40, 2)];
    expect(matchParts(a, b)).toEqual([0, 0, -1, 1]);
  });

  it('refuses a change that is not one shape (largest parts apart, or too many parts)', () => {
    expect(matchParts(enc(0, 0, 10), enc(50, 50, 10))).toBeNull();
    const many = Array.from({ length: 20 }, (_, i) => enc(i * 20, 0, 10)[0]!);
    expect(matchParts(many, many)).toBeNull();
  });

  it('pairs consecutive snapshots of one polity (no year 0)', () => {
    const next = (y: number) => (y === -1 ? 1 : y + 1);
    expect(
      consecutivePairs(
        [
          { id: 'a', polity: 'p', s: -100, e: -1 },
          { id: 'b', polity: 'p', s: 1, e: 50 },
          { id: 'c', polity: 'q', s: 51, e: 60 },
        ],
        next,
      ),
    ).toEqual([['a', 'b']]);
  });
});

describe('planMorph (client)', () => {
  it('morphs each planned part, and grows an unpaired part from its centre', () => {
    const parts = planMorph([sq(0, 0, 10)], [sq(1, 1, 10), sq(40, 40, 2)], [0, 0, -1, 1], 32)!;
    expect(parts).toHaveLength(2);
    const [from, to] = parts[1]!;
    expect(from.length).toBe(to.length);
    // Starts as a point at the island's centre (41, 41).
    expect(Math.abs(from[0]! - 41)).toBeLessThan(1e-9);
    expect(Math.abs(from[1]! - 41)).toBeLessThan(1e-9);
  });

  it('returns null when the plan does not fit the geometry (a stale file)', () => {
    expect(planMorph([sq(0, 0, 1)], [sq(0, 0, 1)], [3, 0], 16)).toBeNull();
  });
});

describe('camera drift and conquest waves', () => {
  const s = (p: string, a: number, lx = 10, ly = 20): ShownPolity => ({ p, a, lx, ly });
  it('finds the largest real change, ignoring re-drawn borders', () => {
    const prev = new Map(
      [s('rome', 4_000_000), s('parthia', 2_000_000), s('tiny', 30_000)].map((x) => [x.p, x]),
    );
    const ch = areaChanges(prev, [
      s('rome', 4_500_000, 30, 40),
      s('parthia', 2_010_000),
      s('kushan', 900_000),
    ]);
    expect(ch.map((c) => [c.polity, c.kind])).toEqual([
      ['kushan', 'new'],
      ['rome', 'gain'],
      ['tiny', 'gone'],
    ]);
    expect(driftTarget(ch)!.polity).toBe('kushan');
    expect(waveCandidates(ch).map((c) => c.polity)).toEqual(['rome']);
    expect(ch.find((c) => c.polity === 'rome')).toMatchObject({ lon: 30, lat: 40 });
  });

  it('eases waves out to their full radius', () => {
    expect(waveRadius(0, 100, 0, 0)).toBe(0);
    const r = waveRadius(1, 100, 1, 2);
    expect(r).toBeGreaterThan(85);
    expect(r).toBeLessThan(115);
  });
});

describe('travellers on the roads', () => {
  const feats = [
    {
      properties: { s: -300, e: 300 },
      geometry: {
        type: 'MultiLineString',
        coordinates: [
          [
            [0, 0],
            [20, 0],
          ],
          [
            [0, 0],
            [0.5, 0],
          ],
        ],
      },
    },
    {
      properties: { s: 800, e: 1000 },
      geometry: {
        type: 'LineString',
        coordinates: [
          [0, 0],
          [5, 5],
        ],
      },
    },
  ];
  it('uses only the roads in force that year', () => {
    expect(linesAt(feats, 100)).toHaveLength(2);
    expect(linesAt(feats, 900)).toHaveLength(1);
    expect(linesAt(feats, 500)).toHaveLength(0);
  });

  it('puts travellers on lines long enough, timed along the path, wrapping at the loop', () => {
    const trips = buildTrips(linesAt(feats, 100), {
      speed: 1,
      loop: 30,
      minLength: 1.5,
      maxTrips: 10,
    });
    // 20° line: 2 travellers (one each way), each 20 s long; the short line gets none.
    const firsts = trips.filter((t) => t.timestamps[0]! >= 0);
    expect(firsts).toHaveLength(2);
    for (const t of trips) {
      expect(t.timestamps).toHaveLength(t.path.length);
      expect(t.timestamps.at(-1)! - t.timestamps[0]!).toBeCloseTo(20);
    }
    expect(firsts[1]!.path[0]).toEqual([20, 0]);
  });
});
