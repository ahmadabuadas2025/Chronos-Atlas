import type { TimePoint } from '@/lib/time/types';
import { PRESENT_YEAR } from '@/lib/time/types';

type Certainty = 'high' | 'medium' | 'low' | 'traditional';

/**
 * An early culture, state or settlement with a sourced site (data/early_cultures.json), as
 * /api/map-meta sends it: [id, en, ar, site en, site ar, lon, lat, start, end, certainty, kind].
 */
export type EarlyTuple = [
  string,
  string,
  string,
  string,
  string,
  number,
  number,
  number,
  number,
  Certainty,
  'culture' | 'state' | 'settlement',
];

export interface EarlyItem {
  id: string;
  en: string;
  ar: string;
  start: number;
  end: number;
  certainty: Certainty;
  kind: EarlyTuple[10];
}

/** One point on the map: a site and every record in force there now. */
export interface EarlyPlace {
  key: string;
  lon: number;
  lat: number;
  site: [string, string];
  items: EarlyItem[];
  /** The most certain of its records (drawn filled when high, faint when medium, a ring when low). */
  certainty: Certainty;
}

/** The calendar year of a moment, deep time included (5000 BCE = 7,025 years ago; no year 0). */
export function calendarYearOf(t: TimePoint): number {
  return t.kind === 'year' ? t.year : PRESENT_YEAR - t.yearsAgo - 1;
}

const RANK: Record<Certainty, number> = { high: 3, medium: 2, low: 1, traditional: 0 };

/** The sites with a record in force at `year`, grouped by site, oldest record first. */
export function earlyAt(list: readonly EarlyTuple[], year: number): EarlyPlace[] {
  const by = new Map<string, EarlyPlace>();
  for (const [id, en, ar, siteEn, siteAr, lon, lat, start, end, certainty, kind] of list) {
    if (year < start || year > end) continue;
    const key = `${lon.toFixed(3)},${lat.toFixed(3)}`;
    let p = by.get(key);
    if (!p) {
      p = { key, lon, lat, site: [siteEn, siteAr], items: [], certainty };
      by.set(key, p);
    }
    p.items.push({ id, en, ar, start, end, certainty, kind });
    if (RANK[certainty] > RANK[p.certainty]) p.certainty = certainty;
  }
  return [...by.values()];
}

/** Changes only when what is drawn changes (so a scrub does not re-render the map). */
export const earlyKey = (places: readonly EarlyPlace[]) =>
  places.map((p) => `${p.key}:${p.items.map((i) => i.id).join(',')}`).join('|');
