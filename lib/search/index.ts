/**
 * Site search over the figures (all published) and the 200 priority places
 * (`places.generated.json`, written by scripts/data/import-overlays.mjs). Pure, client-safe.
 *
 * Every name a record has (English, Arabic, the modern name of an ancient place) is matched
 * in two ways: normalized text (`normalizeText`: Arabic letter forms, diacritics, tatweel,
 * accents and transliteration marks folded) and, for queries of 3+ letters, the shared
 * consonant skeleton (`skeleton`), so a Latin transliteration finds an Arabic-only name and
 * the reverse. Ranking: exact name, then a name or word starting with the query, then the
 * query inside a name, then a skeleton prefix; ties keep the index order (figures by
 * Wikidata sitelinks, places in the review list's order).
 */
import { normalizeText, skeleton } from './normalize';

export interface SearchPlace {
  key: string;
  kind: 'capital' | 'place';
  en: string;
  ar: string | null;
  ar_from: string | null;
  today_en: string | null;
  today_ar: string | null;
  lon: number;
  lat: number;
  start: number;
  end: number;
  dataset: string;
}

export interface SearchFigure {
  id: string;
  en: string;
  ar: string;
  sitelinks: number;
}

export type SearchHit =
  | { kind: 'figure'; id: string; score: number }
  | { kind: 'place'; key: string; score: number };

interface Entry {
  hit: { kind: 'figure'; id: string } | { kind: 'place'; key: string };
  texts: string[];
  skels: string[];
  order: number;
}

export interface SearchIndex {
  entries: Entry[];
}

const keysOf = (names: (string | null | undefined)[]) => {
  const present = names.filter((n): n is string => !!n && n.trim() !== '');
  return {
    texts: [...new Set(present.map(normalizeText).filter(Boolean))],
    skels: [...new Set(present.map(skeleton).filter((s) => s.length >= 2))],
  };
};

/**
 * `disabledDatasets`: places from these datasets are left out (al-Ṯurayyā when its flag is
 * off; the priority list holds none today, but the rule stays with the data).
 */
export function buildSearchIndex(
  figures: readonly SearchFigure[],
  places: readonly SearchPlace[],
  disabledDatasets: ReadonlySet<string> = new Set(),
): SearchIndex {
  const entries: Entry[] = [];
  [...figures]
    .sort((a, b) => b.sitelinks - a.sitelinks || a.en.localeCompare(b.en))
    .forEach((f, i) =>
      entries.push({ hit: { kind: 'figure', id: f.id }, ...keysOf([f.en, f.ar]), order: i }),
    );
  places
    .filter((p) => !disabledDatasets.has(p.dataset))
    .forEach((p, i) =>
      entries.push({
        hit: { kind: 'place', key: p.key },
        ...keysOf([p.en, ...p.en.split('/'), p.ar, p.today_en, p.today_ar]),
        order: 10_000 + i,
      }),
    );
  return { entries };
}

/** Lower is better; Infinity = no match. */
function scoreEntry(e: Entry, q: string, qs: string): number {
  let best = Infinity;
  for (const t of e.texts) {
    if (t === q) return 0;
    if (t.startsWith(q)) best = Math.min(best, 1);
    else if (t.split(' ').some((w) => w.startsWith(q))) best = Math.min(best, 2);
    else if (t.includes(q)) best = Math.min(best, 3);
  }
  if (best === Infinity && qs.length >= 2 && q.replace(/\s/g, '').length >= 3)
    for (const s of e.skels) if (s.startsWith(qs)) best = Math.min(best, s === qs ? 4 : 5);
  return best;
}

export function search(index: SearchIndex, query: string, limit = 10): SearchHit[] {
  const q = normalizeText(query);
  if (!q) return [];
  const qs = skeleton(query);
  return index.entries
    .map((e) => ({ e, score: scoreEntry(e, q, qs) }))
    .filter((x) => x.score < Infinity)
    .sort((a, b) => a.score - b.score || a.e.order - b.e.order)
    .slice(0, limit)
    .map(({ e, score }) => ({ ...e.hit, score }));
}
