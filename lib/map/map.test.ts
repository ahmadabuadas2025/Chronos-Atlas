import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error: plain JS module (checked with // @ts-check)
import { encodeGeometry } from '../../scripts/data/build-geo.mjs';
import { decodeFile, decodeRing, type EncodedFile } from './geoCodec';
import {
  bucketIndex,
  centuryOf,
  hasIndex,
  lodForZoom,
  neighbourBucket,
  nextChange,
  snapshotsAt,
  type IndexEntry,
  type Manifest,
} from './geoIndex';
import { placeLabels } from './labels';
import { canMorph, morph, resample } from './morph';

describe('cgeo codec', () => {
  it('round-trips a polygon with a hole at the file scale (closing point restored)', () => {
    const geom = {
      type: 'Polygon',
      coordinates: [
        [
          [10.123, 20.456],
          [11.5, 20.456],
          [11.5, 21.9],
          [10.123, 21.9],
          [10.123, 20.456],
        ],
        [
          [10.6, 20.9],
          [11, 20.9],
          [11, 21.2],
          [10.6, 20.9],
        ],
      ],
    };
    const file: EncodedFile = {
      v: 1,
      q: 1000,
      f: [
        {
          i: 'x-1-2',
          p: 'x',
          s: 1,
          e: 2,
          c: 1,
          a: 5,
          l: [10.8, 21.1],
          g: encodeGeometry(geom, 1000),
        },
      ],
    };
    const [f] = decodeFile(file);
    expect(f!.geometry.coordinates).toEqual([geom.coordinates]);
    expect(f!.properties).toMatchObject({ id: 'x-1-2', p: 'x', lx: 10.8, ly: 21.1 });
  });

  it('decodes deltas', () => {
    expect(decodeRing([100, 200, 5, 0, 0, 5], 100)).toEqual([
      [1, 2],
      [1.05, 2],
      [1.05, 2.05],
      [1, 2],
    ]);
  });
});

const manifest: Manifest = {
  version: 1,
  inputs: 'x',
  source: { id: 'cliopatria', version: 'v0.2.2', license: 'CC BY 4.0' },
  lods: [
    { lod: 0, minzoom: 0, scale: 100 },
    { lod: 1, minzoom: 3, scale: 1000 },
    { lod: 2, minzoom: 5, scale: 10000 },
  ],
  lod0: [
    [-3400, -551, 1],
    [-550, -1, 1],
    [1, 600, 1],
  ],
};

describe('what to load', () => {
  it('picks the level of detail by zoom and the bucket by year (across the missing year 0)', () => {
    expect([1, 3, 4.9, 5, 9].map((z) => lodForZoom(manifest, z))).toEqual([0, 1, 1, 2, 2]);
    expect(bucketIndex(manifest, -1259)).toBe(0);
    expect(bucketIndex(manifest, -1)).toBe(1);
    expect(bucketIndex(manifest, 1)).toBe(2);
    expect(bucketIndex(manifest, 2000)).toBe(-1);
    expect(neighbourBucket(manifest, 1, 1)).toBe(2);
    expect(neighbourBucket(manifest, 0, -1)).toBe(-1);
  });

  it('detail indexes only within the border data years (no 404s before 3400 BCE)', () => {
    expect(hasIndex(manifest, centuryOf(-3400))).toBe(true);
    expect(hasIndex(manifest, centuryOf(-3401))).toBe(false);
    expect(hasIndex(manifest, centuryOf(-5000))).toBe(false);
    expect(hasIndex(manifest, centuryOf(600))).toBe(true);
    expect(hasIndex(manifest, centuryOf(700))).toBe(false);
  });

  const entries: IndexEntry[] = [
    ['rome-1', 'rome', 100, 150, -10, 30, 40, 55, 10],
    ['rome-2', 'rome', 151, 200, -10, 30, 45, 55, 10],
    ['han-1', 'han', 50, 220, 95, 20, 125, 45, 10],
  ];

  it('selects snapshots in force inside the view, once each', () => {
    const view: [number, number, number, number] = [-20, 20, 60, 60];
    expect(snapshotsAt([...entries, entries[0]!], 117, view).map((e) => e[0])).toEqual(['rome-1']);
    expect(snapshotsAt(entries, 117, [-180, -90, 180, 90]).map((e) => e[0])).toEqual([
      'rome-1',
      'han-1',
    ]);
  });

  it('finds the next change in either direction', () => {
    expect(nextChange(entries, 117, 1)).toBe(151);
    expect(nextChange(entries, 160, -1)).toBe(150);
  });
});

describe('morph', () => {
  const square = (x: number, s: number) => [
    [
      [
        [x, 0],
        [x + s, 0],
        [x + s, s],
        [x, s],
        [x, 0],
      ],
    ],
  ];

  it('resamples evenly and interpolates from a to b', () => {
    expect(resample(square(0, 4)[0]![0]!, 8)).toHaveLength(8);
    const m = morph(square(0, 4), square(1, 4), 16);
    const start = m.at(0)[0]![0]!;
    const end = m.at(1)[0]![0]!;
    expect(Math.min(...start.map((p) => p[0]!))).toBeCloseTo(0);
    expect(Math.min(...end.map((p) => p[0]!))).toBeCloseTo(1);
    expect(start.at(-1)).toEqual(start[0]);
  });

  it('only morphs one-piece shapes that overlap', () => {
    expect(canMorph(square(0, 4), square(1, 4))).toBe(true);
    expect(canMorph(square(0, 4), square(50, 4))).toBe(false);
    const twoEqualParts = [...square(0, 4), ...square(10, 4)];
    expect(canMorph(twoEqualParts, square(0, 4))).toBe(false);
  });
});

describe('label placement', () => {
  it('places the largest first and never overlaps', () => {
    const placed = placeLabels(
      [
        { id: 'small', x: 105, y: 100, width: 60, height: 16, priority: 1 },
        { id: 'big', x: 100, y: 100, width: 80, height: 16, priority: 10 },
        { id: 'far', x: 300, y: 300, width: 80, height: 16, priority: 5 },
        { id: 'edge', x: 2, y: 2, width: 80, height: 16, priority: 50 },
      ],
      { width: 500, height: 400 },
    );
    expect(placed.map((p) => p.id)).toEqual(['big', 'far']);
  });
});

const geo = join(__dirname, '..', '..', 'public', 'data', 'geo');
const built = existsSync(join(geo, 'manifest.json'));
describe.skipIf(!built)('built border files', () => {
  // The body runs while tests are collected, even when skipped: read only when built (CI's
  // check job has no border files).
  const m = (
    built ? JSON.parse(readFileSync(join(geo, 'manifest.json'), 'utf8')) : { lod0: [] }
  ) as Manifest;

  it('load under 300 KB for any moment at world zoom (one bucket per moment)', () => {
    for (const [, , bytes] of m.lod0) expect(bytes).toBeLessThan(300 * 1024);
    for (let k = 1; k < m.lod0.length; k++)
      expect(m.lod0[k]![0]).toBe(m.lod0[k - 1]![1] === -1 ? 1 : m.lod0[k - 1]![1] + 1);
  });

  it('have the screens’ polities at 117 CE, 632 CE and 1259 BCE', () => {
    const at = (year: number) => {
      const b = m.lod0[bucketIndex(m, year)]!;
      const file = JSON.parse(
        readFileSync(join(geo, 'lod0', `${b[0]}_${b[1]}.json`), 'utf8'),
      ) as EncodedFile;
      return new Set(file.f.filter((f) => f.s <= year && year <= f.e).map((f) => f.p));
    };
    expect([...at(117)]).toEqual(
      expect.arrayContaining(['roman-empire', 'parthian-empire', 'han-dynasty', 'kushan-empire']),
    );
    expect([...at(632)]).toEqual(
      expect.arrayContaining(['eastern-roman-empire', 'sasanian-empire', 'tang-dynasty']),
    );
    expect(at(-1259).size).toBeGreaterThanOrEqual(5);
  });
});
