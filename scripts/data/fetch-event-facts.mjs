// @ts-check
/**
 * Wikidata facts for event items, with the references behind each date:
 *
 *   node scripts/data/fetch-event-facts.mjs Q194226 Q815154 …      # or --batch 601 1300
 *
 * --batch takes the picked/clear anchors of data/cache/anchor-matches.json in those years.
 * Writes data/cache/event-facts.json: per QID labels and descriptions (en, ar), sitelinks
 * (count, enwiki, arwiki), classes (P31), dates (P585/P580/P582/P571/P576/P577/P569/P570:
 * value, precision, and each reference: stated-in item, URL, whether it is only "imported
 * from" a Wikimedia project), coordinates (P625), location/country items (P276/P17),
 * participants and people (P710, P112, P50, P170, P61), image (P18), Britannica id (P1417);
 * then labels and coordinates of the items those point to. Polite and cached
 * (scripts/data/polite-fetch.mjs): nothing is asked twice.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { politeGet, stats } from './polite-fetch.mjs';

const OUT = 'data/cache/event-facts.json';
const API = 'https://www.wikidata.org/w/api.php';
const DATE_PROPS = ['P585', 'P580', 'P582', 'P571', 'P576', 'P577', 'P569', 'P570'];
const ITEM_PROPS = ['P31', 'P276', 'P17', 'P710', 'P112', 'P50', 'P170', 'P61', 'P361', 'P793'];

/** @type {{items: Record<string, any>, linked: Record<string, any>}} */
const cache = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : { items: {}, linked: {} };
const save = () => {
  mkdirSync('data/cache', { recursive: true });
  writeFileSync(OUT, JSON.stringify(cache, null, 1) + '\n');
};

const yearOf = (/** @type {string} */ time) => {
  const m = /^([+-])(\d+)-/.exec(time);
  return m ? (m[1] === '-' ? -Number(m[2]) : Number(m[2])) : null;
};
const itemId = (/** @type {any} */ c) => c.mainsnak?.datavalue?.value?.id ?? null;

/** @param {string[]} argv */
function wanted(argv) {
  if (argv[0] !== '--batch') return argv;
  const [from, to] = [Number(argv[1]), Number(argv[2])];
  const matches = JSON.parse(readFileSync('data/cache/anchor-matches.json', 'utf8'));
  return matches
    .filter((/** @type {any} */ m) => m.year >= from && m.year <= to && m.qid)
    .flatMap((/** @type {any} */ m) => (Array.isArray(m.qid) ? m.qid : [m.qid]));
}

/** @param {any} ent */
function summarize(ent) {
  const claims = ent.claims ?? {};
  /** @type {Record<string, any[]>} */ const dates = {};
  for (const p of DATE_PROPS) {
    const vals = (claims[p] ?? [])
      .filter((/** @type {any} */ c) => c.rank !== 'deprecated' && c.mainsnak?.datavalue)
      .map((/** @type {any} */ c) => ({
        year: yearOf(c.mainsnak.datavalue.value.time),
        time: c.mainsnak.datavalue.value.time,
        precision: c.mainsnak.datavalue.value.precision,
        rank: c.rank,
        refs: (c.references ?? []).map((/** @type {any} */ r) => ({
          stated_in: r.snaks?.P248?.[0]?.datavalue?.value?.id ?? null,
          url: r.snaks?.P854?.[0]?.datavalue?.value ?? null,
          pages: r.snaks?.P304?.[0]?.datavalue?.value ?? null,
          imported: Boolean(r.snaks?.P143 || r.snaks?.P4656),
        })),
      }));
    if (vals.length) dates[p] = vals;
  }
  /** @type {Record<string, string[]>} */ const links = {};
  for (const p of ITEM_PROPS) {
    const ids = (claims[p] ?? []).map(itemId).filter(Boolean);
    if (ids.length) links[p] = ids;
  }
  const coord = claims.P625?.find((/** @type {any} */ c) => c.mainsnak?.datavalue)?.mainsnak
    .datavalue.value;
  return {
    en: ent.labels?.en?.value ?? null,
    ar: ent.labels?.ar?.value ?? null,
    description_en: ent.descriptions?.en?.value ?? null,
    description_ar: ent.descriptions?.ar?.value ?? null,
    sitelinks: Object.keys(ent.sitelinks ?? {}).length,
    enwiki: ent.sitelinks?.enwiki?.title ?? null,
    arwiki: ent.sitelinks?.arwiki?.title ?? null,
    dates,
    links,
    coord: coord ? { lat: coord.latitude, lon: coord.longitude } : null,
    image: claims.P18?.[0]?.mainsnak?.datavalue?.value ?? null,
    britannica: claims.P1417?.[0]?.mainsnak?.datavalue?.value ?? null,
  };
}

async function fetchInto(/** @type {string[]} */ ids, /** @type {'items'|'linked'} */ where) {
  const todo = [...new Set(ids)].filter((q) => !(q in cache[where]));
  console.log(`${where}: ${todo.length} to fetch`);
  for (let i = 0; i < todo.length; i += 50) {
    const batch = todo.slice(i, i + 50);
    const props = where === 'items' ? 'labels|descriptions|sitelinks|claims' : 'labels|claims';
    const json = await politeGet(
      `${API}?${new URLSearchParams({ action: 'wbgetentities', ids: batch.join('|'), props, languages: 'en|ar', format: 'json' })}`,
      { onStop: save },
    );
    if (!json) continue;
    for (const [id, ent] of Object.entries(json.entities ?? {})) {
      /** @type {any} */ const e = ent;
      if (where === 'items') cache.items[id] = summarize(e);
      else {
        const coord = e.claims?.P625?.find((/** @type {any} */ c) => c.mainsnak?.datavalue)
          ?.mainsnak.datavalue.value;
        cache.linked[id] = {
          en: e.labels?.en?.value ?? null,
          ar: e.labels?.ar?.value ?? null,
          coord: coord ? { lat: coord.latitude, lon: coord.longitude } : null,
          P31: (e.claims?.P31 ?? []).map(itemId).filter(Boolean),
        };
      }
    }
    save();
  }
}

const ids = wanted(process.argv.slice(2));
await fetchInto(ids, 'items');
// The items they point to: places, countries, people, works cited in references.
const linked = ids.flatMap((q) => {
  const it = cache.items[q];
  if (!it) return [];
  const refs = Object.values(it.dates)
    .flat()
    .flatMap((/** @type {any} */ d) => d.refs.map((/** @type {any} */ r) => r.stated_in))
    .filter(Boolean);
  return [...Object.values(it.links).flat(), ...refs];
});
await fetchInto(linked, 'linked');
console.log(
  `done: ${Object.keys(cache.items).length} items, ${Object.keys(cache.linked).length} linked, ${stats.requests} requests, ${stats.refused} refusals`,
);
