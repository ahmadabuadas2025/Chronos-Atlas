import { packPeriods } from '@/lib/country/periodRows';
import { describe, expect, it } from 'vitest';
import eventsJson from '@/data/events.json';
import figuresJson from '@/data/figures.json';
import periodsJson from '@/data/country_periods.json';
import type { AtlasEvent, Figure } from '@/lib/data/schema';
import {
  containsPoint,
  eventInCountry,
  figureInCountry,
  periodsAt,
  rulingPeriod,
  rulingPeriods,
  shareAt,
  type CountryPeriod,
} from './logic';

const events = eventsJson as unknown as AtlasEvent[];
const figures = figuresJson as unknown as Figure[];
const ev = (id: string) => events.find((e) => e.id === id)!;
const fig = (id: string) => figures.find((f) => f.id === id)!;

const period = (
  id: string,
  polity: string,
  start: number,
  end: number,
  share = 0.5,
): CountryPeriod => ({
  id,
  polity,
  name: { en: id, ar: null },
  start,
  end,
  certainty: 'medium',
  coverage: [[start, end, share]],
  languages: [],
});

/** A square "country" around Damascus and the Golan (lon 35–37, lat 32–34). */
const square: GeoJSON.Polygon = {
  type: 'Polygon',
  coordinates: [
    [
      [35, 32],
      [37, 32],
      [37, 34],
      [35, 34],
      [35, 32],
    ],
  ],
};

describe('country ruling periods', () => {
  const periods = [
    period('empire', 'big-empire', 100, 700, 0.6),
    period('vassal', 'local-kingdom', 300, 400, 0.6),
    period('rival', 'rival-kingdom', 600, 650, 0.9),
  ];

  it('periods in force at a year', () => {
    expect(periodsAt(periods, 350).map((p) => p.id)).toEqual(['empire', 'vassal']);
    expect(periodsAt(periods, 800)).toEqual([]);
  });

  it('largest share of the country rules; ties: smaller territory, then later start', () => {
    const areas = new Map([
      ['big-empire', 5_000_000],
      ['local-kingdom', 40_000],
    ]);
    expect(rulingPeriod(periods, 350, areas)?.id).toBe('vassal');
    expect(rulingPeriod(periods, 350)?.id).toBe('vassal');
    expect(rulingPeriod(periods, 500, areas)?.id).toBe('empire');
    expect(rulingPeriods(periods, 620, areas).map((p) => p.id)).toEqual(['rival', 'empire']);
    expect(shareAt(periods[2]!, 620)).toBe(0.9);
    expect(shareAt(periods[2]!, 700)).toBe(0);
    expect(rulingPeriod(periods, 50)).toBeNull();
  });

  it('every deep-dive country has periods, each covering 15% of it or holding one of its capitals', () => {
    const iso = new Set((periodsJson as { iso: string }[]).map((p) => p.iso));
    expect([...iso].sort()).toEqual(
      ['chn', 'egy', 'ind', 'irn', 'irq', 'ita', 'mex', 'sau', 'syr', 'tur'].sort(),
    );
    const all = periodsJson as unknown as {
      iso: string;
      coverage: [number, number, number][];
      holds: string[];
    }[];
    for (const p of all)
      expect(Math.max(...p.coverage.map((c) => c[2])) >= 0.15 || p.holds.length > 0).toBe(true);
    // Old Kingdom Egypt (9% of today's area) is kept through Memphis.
    const ok = all.find(
      (p) => p.iso === 'egy' && (p as { polity_id?: string }).polity_id === 'old-kingdom-of-egypt',
    );
    expect(ok?.holds).toContain('egy-memphis');
    expect(all.filter((p) => p.iso === 'egy').length).toBeGreaterThan(30);
  });
});

describe('country filters', () => {
  const periods = [period('rashidun', 'rashidun-caliphate', 633, 665)];

  it('point in polygon, holes respected', () => {
    expect(containsPoint(square, [36.3, 33.5])).toBe(true);
    expect(containsPoint(square, [44, 33])).toBe(false);
    const holed: GeoJSON.Polygon = {
      type: 'Polygon',
      coordinates: [
        square.coordinates[0]!,
        [
          [35.5, 32.5],
          [36.5, 32.5],
          [36.5, 33.5],
          [35.5, 33.5],
          [35.5, 32.5],
        ],
      ],
    };
    expect(containsPoint(holed, [36, 33])).toBe(false);
  });

  it('a site belongs by its point; a region or no place by who ruled then', () => {
    // Yarmuk (a site at 35.95, 32.81) lies inside the square.
    expect(eventInCountry(ev('battle-of-the-yarmuk'), square, periods)).toBe(true);
    // Badr (a site in Arabia) does not, whatever its polities.
    expect(eventInCountry(ev('battle-of-badr'), square, periods)).toBe(false);
    // The Ridda wars have only a region point: the Rashidun ruled here in 632–633.
    const ridda = ev('ridda-wars');
    expect(ridda.place?.scale).toBe('region');
    expect(eventInCountry(ridda, square, periods)).toBe(
      ridda.polity_ids.includes('rashidun-caliphate'),
    );
  });

  it('a person belongs when one of their polities ruled the country in their life', () => {
    expect(figureInCountry(fig('umar'), periods)).toBe(true);
    expect(figureInCountry(fig('trajan'), periods)).toBe(false);
  });
});

describe('dynasty band rows', () => {
  const sp = (id: string, start: number, end: number) => ({ id, start, end });

  it('packs overlapping periods on parallel rows, stable in time', () => {
    const rows = packPeriods([sp('a', 0, 100), sp('b', 50, 150), sp('c', 101, 200)], 3);
    expect(rows.map((r) => [r.kind === 'period' ? r.period.id : 'more', r.row])).toEqual([
      ['a', 0],
      ['c', 0],
      ['b', 1],
    ]);
  });

  it('collapses what does not fit in three rows into one +N group on the last row', () => {
    const rows = packPeriods(
      [
        sp('a', 0, 100),
        sp('b', 0, 100),
        sp('c', 0, 50),
        sp('d', 10, 60),
        sp('e', 200, 300),
        sp('f', 210, 220),
      ],
      3,
    );
    const more = rows.filter((r) => r.kind === 'more');
    expect(more).toHaveLength(1);
    expect(more[0]).toMatchObject({ row: 2, start: 0, end: 60 });
    expect(more[0]!.kind === 'more' && more[0]!.periods.map((p) => p.id)).toEqual(['c', 'd']);
    // Nothing on a row overlaps anything else on that row.
    for (const r of rows)
      for (const q of rows)
        if (r !== q && r.row === q.row) expect(r.start > q.end || q.start > r.end).toBe(true);
    expect(rows.every((r) => r.row < 3)).toBe(true);
  });

  it('real data: at most three rows in every country', () => {
    const all = periodsJson as { id: string; iso: string; valid: { start: number; end: number } }[];
    for (const iso of new Set(all.map((p) => p.iso))) {
      const rows = packPeriods(
        all.filter((p) => p.iso === iso).map((p) => ({ id: p.id, ...p.valid })),
        3,
      );
      expect(Math.max(...rows.map((r) => r.row))).toBeLessThan(3);
    }
  });
});

describe('packPeriods handover', () => {
  const bands = [
    { id: 'fatimid', start: 909, end: 1171 },
    { id: 'ayyubid', start: 1171, end: 1260 },
  ];
  it('keeps inclusive end years apart by default, and lets a same-year handover share a row', () => {
    expect(packPeriods(bands, 4).map((x) => x.row)).toEqual([0, 1]);
    expect(packPeriods(bands, 4, true).map((x) => x.row)).toEqual([0, 0]);
  });
});
