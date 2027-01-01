// @ts-check
/**
 * Matches the seed anchors (data/raw/events_seed_anchors.csv) to Wikidata items, politely:
 *
 *   node scripts/data/match-anchors.mjs            # search, then fetch the candidates
 *
 * - One request at a time, at most one per second, with the project user-agent.
 * - A refusal (HTTP 429/503, or the API's "ratelimited"/"maxlag" body) waits as long as
 *   Retry-After asks (else 2^n s) and is retried; three refusals in a row stop the run
 *   (exit code 2) so the owner can decide.
 * - Below 1.0 GB of free memory it saves the cache and stops (exit code 3).
 * - Every answer is cached in data/cache/wikidata-anchors.json, written after each request:
 *   no search or entity is ever asked twice, and a stopped run resumes where it stopped.
 *
 * Cache: { searches: { "<year>|<query>": [[qid, label, description], …] },
 *          fulltext: { "<year>|<query>": [[qid, null, null], …] }  (second pass, see below)
 *          simple:   { "<year>|<query>": [[qid, label, description], …] }  (third pass)
 *          entities: { "<qid>": { en, ar, description, sitelinks, enwiki, arwiki, britannica, dates } } }
 * Choosing the match is done afterwards (scripts/data/pick-anchors.mjs), never here.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { freemem } from 'node:os';
import { dirname } from 'node:path';
import { queryOf, simplify } from './anchor-query.mjs';

const UA = 'chronos-atlas-data-script/0.1 (open-source history atlas)';
const API = 'https://www.wikidata.org/w/api.php';
const CSV = 'data/raw/events_seed_anchors.csv';
const CACHE = 'data/cache/wikidata-anchors.json';
const MIN_GAP_MS = 1000;
const MAX_REFUSALS = 3;
/** Below this much free memory the run saves the cache and stops (exit code 3). 1.0 GB for
 * this light script (owner, 2027-01-01); builds, tests and dev servers keep 1.5 GB. */
const MIN_FREE_BYTES = 1.0 * 1024 ** 3;

const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

/** @type {{searches: Record<string, [string, string|null, string|null][]>, fulltext: Record<string, [string, string|null, string|null][]>, entities: Record<string, any>}} */
const cache = existsSync(CACHE)
  ? JSON.parse(readFileSync(CACHE, 'utf8'))
  : { searches: {}, entities: {} };
cache.searches ??= {};
cache.entities ??= {};
cache.fulltext ??= {};
const save = () => {
  mkdirSync(dirname(CACHE), { recursive: true });
  writeFileSync(CACHE, JSON.stringify(cache, null, 1) + '\n');
};

let last = 0;
let refusals = 0;
let requests = 0;

/** One polite GET. Returns parsed JSON, or null for a non-refusal error. */
async function get(/** @type {string} */ url) {
  for (;;) {
    if (freemem() < MIN_FREE_BYTES) {
      save();
      console.error(
        `paused: ${(freemem() / 1024 ** 3).toFixed(2)} GB free (< 1.0 GB); ` +
          `${Object.keys(cache.searches).length} searches, ${Object.keys(cache.entities).length} entities cached`,
      );
      process.exit(3);
    }
    const wait = last + MIN_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    requests++;
    let res;
    try {
      res = await fetch(url, { headers: { 'User-Agent': UA } });
    } catch (e) {
      console.error(`network error (${String(e)}), retrying in 5 s`);
      await sleep(5000);
      continue;
    }
    let refusedFor = null;
    if (res.status === 429 || res.status === 503) {
      refusedFor = Number(res.headers.get('retry-after')) || 2 ** (refusals + 1);
    } else if (res.ok) {
      const json = await res.json();
      const code = json?.error?.code;
      if (code !== 'ratelimited' && code !== 'maxlag') {
        refusals = 0;
        return json;
      }
      refusedFor = Number(res.headers.get('retry-after')) || 2 ** (refusals + 1);
    } else {
      console.error(`HTTP ${res.status} for ${url}: skipped`);
      refusals = 0;
      return null;
    }
    refusals++;
    console.error(`refused (${refusals} in a row), Retry-After ${refusedFor} s`);
    if (refusals >= MAX_REFUSALS) {
      save();
      console.error(`stopping after ${MAX_REFUSALS} refusals in a row (${requests} requests made)`);
      process.exit(2);
    }
    await sleep(refusedFor * 1000);
  }
}

/** The CSV's anchors, each title split at ';' (a few rows name two events). */
function anchors() {
  const [, ...lines] = readFileSync(CSV, 'utf8').trim().split(/\r?\n/);
  return lines.flatMap((line) => {
    const m = /^(-?\d+),(.*),([^,]*),([^,]*)$/.exec(line);
    if (!m) throw new Error(`bad CSV line: ${line}`);
    const [, year, title] = m;
    return title
      .replace(/^"|"$/g, '')
      .split(';')
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => ({ year: Number(year), title: t }));
  });
}

/** Wikidata time "+0632-06-08T00:00:00Z" -> year (negative = BCE, no year 0). */
const yearOf = (/** @type {string} */ time) => {
  const m = /^([+-])(\d+)-/.exec(time);
  return m ? (m[1] === '-' ? -Number(m[2]) : Number(m[2])) : null;
};

const list = anchors();
const todo = list.filter((a) => !(`${a.year}|${queryOf(a.title)}` in cache.searches));
console.log(`${list.length} anchors, ${todo.length} searches to do`);
for (const a of todo) {
  const q = queryOf(a.title);
  const url = `${API}?${new URLSearchParams({ action: 'wbsearchentities', search: q, language: 'en', uselang: 'en', type: 'item', limit: '5', format: 'json' })}`;
  const json = await get(url);
  if (!json) continue;
  cache.searches[`${a.year}|${q}`] = (json.search ?? []).map((/** @type {any} */ x) => [
    x.id,
    x.label ?? null,
    x.description ?? null,
  ]);
  save();
}

// Second pass for anchors the label search found nothing for (it matches only the start of a
// name, so "Sasanian Empire founded" finds nothing): Wikidata's full-text search, which
// matches words anywhere in an item. Cached apart, under `fulltext`.
const empty = list.filter((a) => {
  const k = `${a.year}|${queryOf(a.title)}`;
  return cache.searches[k]?.length === 0 && !(k in cache.fulltext);
});
console.log(`${empty.length} full-text searches to do`);
for (const a of empty) {
  const q = queryOf(a.title);
  const url = `${API}?${new URLSearchParams({ action: 'query', list: 'search', srsearch: q, srnamespace: '0', srlimit: '5', srprop: '', format: 'json' })}`;
  const json = await get(url);
  if (!json) continue;
  cache.fulltext[`${a.year}|${q}`] = (json.query?.search ?? []).map((/** @type {any} */ x) => [
    x.title,
    null,
    null,
  ]);
  save();
}

// Third pass, for anchors still without candidates: the label search on the shortened title.
cache.simple ??= {};
const bare = list.filter((a) => {
  const k = `${a.year}|${queryOf(a.title)}`;
  const q = simplify(a.title);
  return (
    cache.searches[k]?.length === 0 &&
    !cache.fulltext[k]?.length &&
    q &&
    q !== queryOf(a.title) &&
    !(k in cache.simple)
  );
});
console.log(`${bare.length} shortened-title searches to do`);
for (const a of bare) {
  const q = simplify(a.title);
  const url = `${API}?${new URLSearchParams({ action: 'wbsearchentities', search: q, language: 'en', uselang: 'en', type: 'item', limit: '5', format: 'json' })}`;
  const json = await get(url);
  if (!json) continue;
  cache.simple[`${a.year}|${queryOf(a.title)}`] = (json.search ?? []).map(
    (/** @type {any} */ x) => [x.id, x.label ?? null, x.description ?? null],
  );
  save();
}

// The top 3 candidates of every search: labels, sitelinks, Britannica id, dates.
const wanted = [
  ...new Set(
    [
      ...Object.values(cache.searches),
      ...Object.values(cache.fulltext),
      ...Object.values(cache.simple ?? {}),
    ]
      .flatMap((c) => c.slice(0, 3))
      .map(([id]) => id),
  ),
].filter((id) => !(id in cache.entities));
console.log(`${wanted.length} entities to fetch`);
for (let i = 0; i < wanted.length; i += 50) {
  const ids = wanted.slice(i, i + 50);
  const url = `${API}?${new URLSearchParams({ action: 'wbgetentities', ids: ids.join('|'), props: 'labels|descriptions|sitelinks|claims', languages: 'en|ar', format: 'json' })}`;
  const json = await get(url);
  if (!json) continue;
  for (const [id, e] of Object.entries(json.entities ?? {})) {
    /** @type {any} */ const ent = e;
    const claims = ent.claims ?? {};
    /** @type {Record<string, number[]>} */ const dates = {};
    for (const p of ['P585', 'P580', 'P582', 'P571', 'P576']) {
      const ys = (claims[p] ?? [])
        .filter((/** @type {any} */ c) => c.rank !== 'deprecated' && c.mainsnak?.datavalue)
        .map((/** @type {any} */ c) => yearOf(c.mainsnak.datavalue.value.time))
        .filter((/** @type {number|null} */ y) => y !== null);
      if (ys.length) dates[p] = ys;
    }
    cache.entities[id] = {
      en: ent.labels?.en?.value ?? null,
      ar: ent.labels?.ar?.value ?? null,
      description: ent.descriptions?.en?.value ?? null,
      sitelinks: Object.keys(ent.sitelinks ?? {}).length,
      enwiki: ent.sitelinks?.enwiki?.title ?? null,
      arwiki: ent.sitelinks?.arwiki?.title ?? null,
      britannica: claims.P1417?.[0]?.mainsnak?.datavalue?.value ?? null,
      instance: (claims.P31 ?? [])
        .map((/** @type {any} */ c) => c.mainsnak?.datavalue?.value?.id)
        .filter(Boolean),
      dates,
    };
  }
  save();
}
console.log(
  `done: ${Object.keys(cache.searches).length} searches, ${Object.keys(cache.entities).length} entities cached, ${requests} requests this run`,
);
