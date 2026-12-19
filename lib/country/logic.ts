import { lifeRange, whenRange, type ChronicleBundle } from '@/lib/chronicle/select';
import type { AtlasEvent, Figure } from '@/lib/data/schema';
import type { Certainty } from '@/lib/design/labels';
import { PRESENT_YEAR } from '@/lib/time/types';

/** One ruling period of a modern country (data/country_periods.json), as the client needs it. */
export interface CountryPeriod {
  id: string;
  polity: string | null;
  name: { en: string; ar: string | null };
  start: number;
  end: number;
  certainty: Certainty;
  /** Official languages of the ruling polity (Wikidata P37); empty = [NO DATA]. */
  languages: { qid: string; name: { en: string; ar: string | null } }[];
}

export type Bbox = readonly [number, number, number, number];

/** Everything the country view needs, built on the server (app/[locale]/country/[iso]). */
export interface CountryInfo {
  iso: string;
  name: { en: string; ar: string };
  bbox: Bbox;
  /** Modern capital (Natural Earth): the point the ruling periods are derived from. */
  capital: { name: string; lon: number; lat: number };
  periods: CountryPeriod[];
  /** [year, people, certainty]: OWID estimates for the modern territory. */
  population: [number, number, Certainty][];
}

/** Periods in force at `year`. */
export function periodsAt(periods: readonly CountryPeriod[], year: number): CountryPeriod[] {
  return periods.filter((p) => p.start <= year && year <= p.end);
}

/**
 * The ruling period at `year`: of the periods in force, the polity with the smallest territory
 * on the map now (a vassal or local dynasty inside an empire rules the place more directly; the
 * server's getCountryAt uses the same rule). Without areas, the one that began last.
 */
export function rulingPeriod(
  periods: readonly CountryPeriod[],
  year: number,
  areas?: ReadonlyMap<string, number>,
): CountryPeriod | null {
  const now = periodsAt(periods, year);
  if (!now.length) return null;
  const area = (p: CountryPeriod) => (p.polity ? areas?.get(p.polity) : undefined) ?? Infinity;
  return [...now].sort((a, b) => area(a) - area(b) || b.start - a.start)[0]!;
}

/** Calendar year of a years-ago value (no year 0). */
const yearOfAgo = (ago: number) => {
  const astro = PRESENT_YEAR - ago;
  return astro <= 0 ? astro - 1 : astro;
};

/** Point in (multi)polygon, holes respected. */
export function containsPoint(g: GeoJSON.Geometry | null | undefined, [x, y]: [number, number]) {
  const inRing = (r: GeoJSON.Position[]) => {
    let c = false;
    for (let i = 0, k = r.length - 1; i < r.length; k = i++) {
      const [xi, yi] = r[i] as [number, number];
      const [xk, yk] = r[k] as [number, number];
      if (yi > y !== yk > y && x < ((xk - xi) * (y - yi)) / (yk - yi) + xi) c = !c;
    }
    return c;
  };
  const polys =
    g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : [];
  return polys.some((p) => inRing(p[0] ?? []) && !p.slice(1).some(inRing));
}

/** Did one of these polities rule the country at some time in [from, to] (calendar years)? */
function ruledBy(
  periods: readonly CountryPeriod[],
  polities: readonly string[],
  from: number,
  to: number,
) {
  return periods.some(
    (p) => p.polity !== null && polities.includes(p.polity) && p.start <= to && from <= p.end,
  );
}

/**
 * An event belongs to the country when its site lies inside the modern border; an event with
 * no site (or only a region point) belongs when one of its polities ruled the country then.
 */
export function eventInCountry(
  e: AtlasEvent,
  border: GeoJSON.Geometry,
  periods: readonly CountryPeriod[],
): boolean {
  if (e.place && e.place.scale === 'site') return containsPoint(border, [e.place.lon, e.place.lat]);
  const [older, younger] = whenRange(e.when);
  return ruledBy(periods, e.polity_ids, yearOfAgo(older), yearOfAgo(younger));
}

/** A person belongs when a polity of theirs (or of a reign) ruled the country in their life. */
export function figureInCountry(f: Figure, periods: readonly CountryPeriod[]): boolean {
  const life = lifeRange(f);
  if (!life) return false;
  const polities = [...f.polity_ids, ...f.reigns.map((r) => r.polity_id)];
  return ruledBy(periods, polities, yearOfAgo(life[0]), yearOfAgo(life[1]));
}

/** The Chronicle bundle narrowed to one country (events, people, their documents and images). */
export function filterBundle(
  b: ChronicleBundle,
  border: GeoJSON.Geometry,
  periods: readonly CountryPeriod[],
): ChronicleBundle {
  const events = b.events.filter((e) => eventInCountry(e, border, periods));
  const figures = b.figures.filter((f) => figureInCountry(f, periods));
  const people = new Set(figures.map((f) => f.id));
  const documents = b.documents.filter(
    (d) => d.author_figure_id !== null && people.has(d.author_figure_id),
  );
  const kept = new Set([
    ...events.map((e) => `event:${e.id}`),
    ...figures.map((f) => `figure:${f.id}`),
    ...documents.map((d) => `document:${d.id}`),
  ]);
  const images = b.images.filter(
    (i) => i.subject.kind === 'polity' || kept.has(`${i.subject.kind}:${i.subject.id}`),
  );
  return { ...b, events, figures, documents, images };
}
