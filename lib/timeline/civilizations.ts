import type { CivilizationKind, CivilizationOverview, EarlyCulture } from '@/lib/data/schema';
import { CONTINENT_COLORS } from '@/lib/design/tokens';
import type { Certainty } from '@/lib/design/labels';
import { PRESENT_YEAR } from '@/lib/time/types';
import { CIV_ROW_IDS, type CivRowId } from './lanes';

/** A band of the civilizations overview lane (the shape BandLane draws). */
export interface CivBand {
  id: string;
  start: number;
  startLatest?: number;
  end: number;
  endEarliest?: number;
  /** Continuing to the present (`end: null` in the data). */
  continuing?: boolean;
  name: { en: string; ar: string | null };
  color: string;
  /** Cultures and periods are drawn hatched and thin; states and empires solid. */
  form: CivilizationKind;
  note?: { en: string; ar: string | null };
  select: {
    kind: 'civilization' | 'culture';
    id: string;
    certainty: Certainty;
    /** Cliopatria polities it covers (outlined on the map when chosen). */
    linked?: string[];
  };
}

/** Early-culture regions on the continent rows (the owner placed Mesopotamia and Persia in Asia). */
const REGION_CONTINENT: Record<EarlyCulture['region'], CivRowId> = {
  mesopotamia: 'asia',
  elam: 'asia',
  indus: 'asia',
  china: 'asia',
  levant: 'west-asia',
  anatolia: 'west-asia',
  arabia: 'west-asia',
  egypt: 'africa',
  nubia: 'africa',
  aegean: 'europe',
  andes: 'americas',
  maya: 'americas',
};

/** Years ago as a calendar year (no year 0): 65,000 years ago = 62975 BCE. */
const yearOfAgo = (ago: number) => PRESENT_YEAR - ago - 1;

/**
 * The bands of each continent row: the overview records (main sequences, antiquity to today)
 * and the early cultures and states (the sequences before them), oldest first.
 */
export function civilizationRows(
  overview: readonly CivilizationOverview[],
  early: readonly EarlyCulture[],
): Record<CivRowId, CivBand[]> {
  const rows = Object.fromEntries(CIV_ROW_IDS.map((c) => [c, [] as CivBand[]])) as Record<
    CivRowId,
    CivBand[]
  >;
  for (const c of overview) {
    const start = 'year' in c.start ? c.start.year : yearOfAgo(c.start.ago);
    rows[c.continent].push({
      id: c.id,
      start,
      ...('year' in c.start && c.start.latest !== undefined ? { startLatest: c.start.latest } : {}),
      end: c.end ? c.end.year : PRESENT_YEAR,
      ...(c.end?.earliest !== undefined ? { endEarliest: c.end.earliest } : {}),
      ...(c.end ? {} : { continuing: true }),
      name: { en: c.name.en, ar: c.name.ar },
      color: CONTINENT_COLORS[c.continent],
      form: c.kind,
      ...(c.note ? { note: { en: c.note.en, ar: c.note.ar } } : {}),
      select: {
        kind: 'civilization',
        id: c.id,
        certainty: c.certainty,
        ...(c.polity_ids.length ? { linked: c.polity_ids } : {}),
      },
    });
  }
  for (const c of early) {
    if (c.kind === 'settlement') continue;
    const continent = REGION_CONTINENT[c.region];
    rows[continent].push({
      id: c.id,
      start: c.valid.start,
      ...(c.valid.start_latest !== undefined ? { startLatest: c.valid.start_latest } : {}),
      end: c.valid.end,
      name: { en: c.name.en, ar: c.name.ar },
      color: CONTINENT_COLORS[continent],
      form: c.kind === 'state' ? 'state' : 'culture',
      ...(c.note ? { note: { en: c.note.en, ar: c.note.ar } } : {}),
      select: { kind: 'culture', id: c.id, certainty: c.certainty },
    });
  }
  for (const c of CIV_ROW_IDS) rows[c].sort((a, b) => a.start - b.start || b.end - a.end);
  return rows;
}

/**
 * Bands to highlight: those linked to the polities hovered and selected on the map, and the
 * civilization chosen now.
 */
export function highlightedBands(
  rows: Partial<Record<CivRowId, readonly CivBand[]>>,
  polities: readonly (string | null)[],
  chosen: string | null,
): ReadonlySet<string> {
  const out = new Set<string>();
  if (chosen) out.add(chosen);
  const want = polities.filter((p): p is string => !!p);
  if (want.length)
    for (const c of CIV_ROW_IDS)
      for (const b of rows[c] ?? [])
        if (want.some((p) => b.select.linked?.includes(p))) out.add(b.id);
  return out;
}
