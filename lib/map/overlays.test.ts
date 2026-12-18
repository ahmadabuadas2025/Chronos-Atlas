import { describe, expect, it } from 'vitest';
import {
  chain,
  fromWorldMercator,
  noYearZero,
  parseCsv,
  parseUrbanCsv,
  quantize,
  simplify,
} from '../../scripts/data/overlay-lib.mjs';
import {
  creditedSources,
  intersects,
  packsFor,
  populationYear,
  type OverlayManifest,
  type Pack,
} from './overlays';

const pack = (p: Partial<Pack>): Pack => ({
  id: 'x',
  kind: 'routes',
  url: '/x.json',
  s: -300,
  e: 300,
  minzoom: 0,
  maxzoom: 4,
  bbox: null,
  bytes: 1,
  sources: ['itinere'],
  ...p,
});

describe('importer helpers', () => {
  it('inverts ellipsoidal World Mercator (EPSG:3395)', () => {
    // Jerusalem–Ramla road start in Pažout's file vs. its known position (~35.0 E, 31.6 N).
    const [lon, lat] = fromWorldMercator(3895005.3081, 3719695.3635);
    expect(lon).toBeCloseTo(34.99, 1);
    expect(lat).toBeGreaterThan(31.5);
    expect(lat).toBeLessThan(31.9);
    expect(fromWorldMercator(0, 0)).toEqual([0, 0]);
  });

  it('simplifies lines but keeps both ends', () => {
    const line = [
      [0, 0],
      [1, 0.001],
      [2, 0],
      [3, 1],
    ];
    expect(simplify(line, 0.01)).toEqual([
      [0, 0],
      [2, 0],
      [3, 1],
    ]);
    expect(simplify([[0, 0]], 1)).toEqual([[0, 0]]);
  });

  it('quantizes and drops repeated points', () => {
    expect(
      quantize(
        [
          [1.234, 2.345],
          [1.2341, 2.3451],
          [1.3, 2.4],
        ],
        2,
      ),
    ).toEqual([
      [1.23, 2.35],
      [1.3, 2.4],
    ]);
  });

  it('chains touching segments, reversing where needed, only within a property set', () => {
    const segs = [
      {
        k: 'a',
        points: [
          [0, 0],
          [1, 0],
        ],
      },
      {
        k: 'a',
        points: [
          [2, 0],
          [1, 0],
        ],
      },
      {
        k: 'b',
        points: [
          [2, 0],
          [3, 0],
        ],
      },
    ];
    const out = chain(segs, (s: { k: string }) => s.k);
    expect(out).toHaveLength(2);
    const a = out.find((s: { k: string }) => s.k === 'a');
    expect(a?.points).toHaveLength(3);
  });

  it('has no year 0', () => {
    expect(noYearZero(0)).toBe(1);
    expect(noYearZero(-5)).toBe(-5);
  });

  it('parses quoted CSV', () => {
    expect(parseCsv('a,b\r\n"x, y","he said ""hi"""\n')).toEqual([
      ['a', 'b'],
      ['x, y', 'he said "hi"'],
    ]);
  });

  it('reads the urban population layout and refuses other files', () => {
    const csv =
      'City,OtherName,Country,Latitude,Longitude,Certainty,BC_100,AD_1,AD_100\n' +
      'Roma,,Italy,41.9,12.5,1,,"450,000",\n' +
      'Nowhere,,X,1,1,2,,,\n';
    const rows = parseUrbanCsv(csv);
    expect(rows).toEqual([
      {
        city: 'Roma',
        country: 'Italy',
        lat: 41.9,
        lon: 12.5,
        certainty: '1',
        pop: [[1, 450000]],
      },
      { city: 'Nowhere', country: 'X', lat: 1, lon: 1, certainty: '2', pop: [] },
    ]);
    expect(parseUrbanCsv('name,lat\nx,1\n')).toBeNull();
  });
});

describe('overlay packs', () => {
  const manifest: OverlayManifest = {
    generated: '2026-12-18',
    tile: 10,
    packs: [
      pack({ id: 'roman-z0' }),
      pack({ id: 'roman-z4-30_4', minzoom: 4, maxzoom: 24, bbox: [30, 40, 40, 50] }),
      pack({ id: 'cities', kind: 'cities', s: -5000, e: 2026, maxzoom: 24, sources: ['pleiades'] }),
    ],
  };
  const world: [number, number, number, number] = [-180, -85, 180, 85];
  const all = { routes: true, cities: true };

  it('picks packs by year, zoom, view and layer', () => {
    const ids = (q: Parameters<typeof packsFor>[1]) => packsFor(manifest, q).map((p) => p.id);
    expect(ids({ year: 117, zoom: 2, bounds: world, layers: all })).toEqual(['roman-z0', 'cities']);
    expect(ids({ year: 632, zoom: 2, bounds: world, layers: all })).toEqual(['cities']);
    expect(ids({ year: 117, zoom: 5, bounds: [32, 42, 36, 46], layers: all })).toEqual([
      'roman-z4-30_4',
      'cities',
    ]);
    expect(ids({ year: 117, zoom: 5, bounds: [0, 0, 4, 4], layers: all })).toEqual(['cities']);
    expect(
      ids({ year: 117, zoom: 2, bounds: world, layers: { routes: false, cities: true } }),
    ).toEqual(['cities']);
    expect(ids({ year: null, zoom: 2, bounds: world, layers: all })).toEqual([]);
  });

  it('loads tiles just outside the view (margin)', () => {
    expect(intersects([10, 0, 20, 10], [0, 0, 9, 9])).toBe(true);
    expect(intersects([30, 0, 40, 10], [0, 0, 9, 9])).toBe(false);
  });

  it('sizes by the latest population year at or before the moment, never interpolated', () => {
    expect(populationYear([-100, 1, 100], 50)).toBe(1);
    expect(populationYear([-100, 1, 100], -200)).toBeNull();
    expect(populationYear(undefined, 50)).toBeNull();
  });

  it('credits each dataset once, in a stable order', () => {
    expect(
      creditedSources([
        pack({ sources: ['pleiades'] }),
        pack({ sources: ['itinere', 'pleiades'] }),
      ]),
    ).toEqual(['itinere', 'pleiades']);
    const mixed = pack({
      sources: ['pleiades', 'althurayya'],
      spans: { pleiades: [-800, 640], althurayya: [800, 1000] },
    });
    expect(creditedSources([mixed], 117)).toEqual(['pleiades']);
    expect(creditedSources([mixed], 900)).toEqual(['althurayya']);
  });
});
