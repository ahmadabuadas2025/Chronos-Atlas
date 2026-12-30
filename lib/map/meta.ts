/**
 * The map's metadata, sent once to the client (GET /api/map-meta, built statically from the
 * DataSource): polity names and colours, capitals, reigns, world population. Compact tuples
 * keep it small; geometry is loaded separately (public/data/geo).
 */
import type { EarlyTuple } from './early';
import type { ColorToken } from '@/lib/design/tokens';
import type { Certainty } from '@/lib/design/labels';
import type { DataSource } from '@/lib/data/source';

/** [en, ar | null, lon, lat, first year, last year] */
export type CapitalTuple = [string, string | null, number, number, number, number];
/** [en, ar | null, colour, capitals] */
export type PolityTuple = [string, string | null, ColorToken, CapitalTuple[]];
/** [en, ar, polity id, first year, last year] */
export type ReignTuple = [string, string, string, number, number];
/** [year, people, certainty] */
export type PopulationTuple = [number, number, Certainty];

/** [en, ar, start, end]: a name in force over a span. */
export type PlaceNameTuple = [string, string, number, number];
/** [id, en, ar, lon, lat, start, earlier names]: a place marked in the Islamic focus. */
/** [id, en, ar, lon, lat, start, earlier names, certainty, note [en, ar] or null]. */
export type FocusPlaceTuple = [
  string,
  string,
  string,
  number,
  number,
  number,
  PlaceNameTuple[],
  'high' | 'medium' | 'low' | 'traditional',
  [string, string] | null,
  /** Display label for the start [en, ar] (Mecca: 6th century), or null = the year. */
  [string, string] | null,
];

export interface MapMeta {
  polities: Record<string, PolityTuple>;
  reigns: ReignTuple[];
  population: PopulationTuple[];
  /** Muslim-ruled polities (data/muslim_rule.json), highlighted in the Islamic focus. */
  muslim: string[];
  /** Places marked in the Islamic focus (data/focus_places.json). */
  places: FocusPlaceTuple[];
  /** Early cultures, states and settlements with a sourced site (data/early_cultures.json). */
  early: EarlyTuple[];
}

export async function buildMapMeta(ds: DataSource): Promise<MapMeta> {
  const polities: Record<string, PolityTuple> = {};
  for (const p of await ds.getPolities()) {
    polities[p.id] = [
      p.name.en,
      p.name.ar,
      p.color ?? 'bronze',
      p.capitals.map((c) => [c.name.en, c.name.ar, c.lon, c.lat, c.valid.start, c.valid.end]),
    ];
  }
  const reigns: ReignTuple[] = (await ds.getRulers()).flatMap((f) =>
    f.reigns.map((r): ReignTuple => [
      f.name.en,
      f.name.ar,
      r.polity_id,
      r.valid.start,
      r.valid.end,
    ]),
  );
  const population = (await ds.getStats({ metric: 'population', scope: 'world' }))
    .flatMap((s): PopulationTuple[] =>
      s.at.kind === 'point' && 'year' in s.at.at ? [[s.at.at.year, s.value, s.certainty]] : [],
    )
    .sort((a, b) => a[0] - b[0]);
  const muslim = (await ds.getMuslimRule()).map((m) => m.polity_id);
  const places = (await ds.getFocusPlaces('islam')).map((p): FocusPlaceTuple => [
    p.id,
    p.name.en,
    p.name.ar,
    p.lon,
    p.lat,
    p.start,
    p.names.map((n): PlaceNameTuple => [n.name.en, n.name.ar, n.start, n.end]),
    p.certainty,
    p.note ? [p.note.text.en, p.note.text.ar] : null,
    p.start_label ? [p.start_label.en, p.start_label.ar] : null,
  ]);
  const early = (await ds.getEarlyCultures()).flatMap((c): EarlyTuple[] =>
    c.site
      ? [
          [
            c.id,
            c.name.en,
            c.name.ar ?? c.name.en,
            c.site.name.en,
            c.site.name.ar ?? c.site.name.en,
            c.site.lon,
            c.site.lat,
            c.valid.start,
            c.valid.end,
            c.certainty,
            c.kind,
          ],
        ]
      : [],
  );
  return { polities, reigns, population, muslim, places, early };
}

/**
 * The marked places that exist at `year`, under the name in force then (Constantinople in
 * 1000, Istanbul from 1453; Yathrib before 622). Nothing in deep time.
 */
export interface FocusPlaceNow {
  id: string;
  en: string;
  ar: string;
  lon: number;
  lat: number;
  /** First year shown (its first sourced mention or existence). */
  start: number;
  certainty: FocusPlaceTuple[7];
  note: [string, string] | null;
  startLabel: [string, string] | null;
}

export function placesAt(places: readonly FocusPlaceTuple[], year: number): FocusPlaceNow[] {
  return places
    .filter((p) => p[5] <= year)
    .map(([id, en, ar, lon, lat, start, names, certainty, note, startLabel]) => {
      const old = names.find((n) => n[2] <= year && year <= n[3]);
      return {
        id,
        en: old ? old[0] : en,
        ar: old ? old[1] : ar,
        lon,
        lat,
        start,
        certainty,
        note,
        startLabel: startLabel ?? null,
      };
    });
}

/** The estimate for the latest source year at or before `year` (never interpolated). */
export function populationAt(
  series: readonly PopulationTuple[],
  year: number,
): PopulationTuple | null {
  let best: PopulationTuple | null = null;
  for (const p of series) if (p[0] <= year) best = p;
  return best;
}

/** Capitals of a polity in force at `year`. */
export function capitalsAt(p: PolityTuple, year: number): CapitalTuple[] {
  return p[3].filter((c) => c[4] <= year && year <= c[5]);
}

/** Rulers of a polity at `year` (several in a year of succession). */
export function rulersAt(
  reigns: readonly ReignTuple[],
  polityId: string,
  year: number,
): ReignTuple[] {
  return reigns.filter((r) => r[2] === polityId && r[3] <= year && year <= r[4]);
}
