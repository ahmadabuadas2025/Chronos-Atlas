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
  type CountryPeriod,
} from './logic';

const events = eventsJson as unknown as AtlasEvent[];
const figures = figuresJson as unknown as Figure[];
const ev = (id: string) => events.find((e) => e.id === id)!;
const fig = (id: string) => figures.find((f) => f.id === id)!;

const period = (id: string, polity: string, start: number, end: number): CountryPeriod => ({
  id,
  polity,
  name: { en: id, ar: null },
  start,
  end,
  certainty: 'medium',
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
    period('empire', 'big-empire', 100, 700),
    period('vassal', 'local-kingdom', 300, 400),
  ];

  it('periods in force at a year', () => {
    expect(periodsAt(periods, 350).map((p) => p.id)).toEqual(['empire', 'vassal']);
    expect(periodsAt(periods, 800)).toEqual([]);
  });

  it('the smallest territory on the map rules; without areas the one that began last', () => {
    const areas = new Map([
      ['big-empire', 5_000_000],
      ['local-kingdom', 40_000],
    ]);
    expect(rulingPeriod(periods, 350, areas)?.id).toBe('vassal');
    expect(rulingPeriod(periods, 350)?.id).toBe('vassal');
    expect(rulingPeriod(periods, 500, areas)?.id).toBe('empire');
    expect(rulingPeriod(periods, 50)).toBeNull();
  });

  it('every deep-dive country has periods, and Egypt keeps its 49', () => {
    const iso = new Set((periodsJson as { iso: string }[]).map((p) => p.iso));
    expect([...iso].sort()).toEqual(
      ['chn', 'egy', 'ind', 'irn', 'irq', 'ita', 'mex', 'sau', 'syr', 'tur'].sort(),
    );
    expect((periodsJson as { iso: string }[]).filter((p) => p.iso === 'egy')).toHaveLength(49);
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
