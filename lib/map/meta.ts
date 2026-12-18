/**
 * The map's metadata, sent once to the client (GET /api/map-meta, built statically from the
 * DataSource): polity names and colours, capitals, reigns, world population. Compact tuples
 * keep it small; geometry is loaded separately (public/data/geo).
 */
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

export interface MapMeta {
  polities: Record<string, PolityTuple>;
  reigns: ReignTuple[];
  population: PopulationTuple[];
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
  return { polities, reigns, population };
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
