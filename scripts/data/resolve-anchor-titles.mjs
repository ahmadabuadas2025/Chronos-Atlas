// @ts-check
/**
 * Fourth pass of the anchor matching: the suggested English Wikipedia articles
 * (data/cache/anchor-enwiki-titles.json) resolved to their Wikidata items, then those items'
 * labels, descriptions, sitelinks, classes and dates (births and deaths included).
 *
 *   node scripts/data/resolve-anchor-titles.mjs
 *
 * Same rules as match-anchors.mjs: one request at a time, at most 1 a second, project
 * user-agent, Retry-After obeyed, stop after 3 refusals in a row (exit 2) or below 1.0 GB of
 * free memory (exit 3); every answer cached in data/cache/wikidata-anchors.json under
 * `enwiki` (title -> QID or null) and `resolved` (QID -> item), so nothing is asked twice.
 * Titles go through Wikipedia's pageprops (the sitelink from the article side), which follows
 * redirects ("Battle of Yarmouk" -> "Battle of the Yarmuk").
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { freemem } from 'node:os';

const UA = 'chronos-atlas-data-script/0.1 (open-source history atlas)';
const CACHE = 'data/cache/wikidata-anchors.json';
const TITLES = 'data/cache/anchor-enwiki-titles.json';
/** Runner-up suggestions, looked up the same way (never written from memory). */
const RUNNERS = 'data/cache/anchor-runnerup-titles.json';
const MIN_GAP_MS = 1000;
const MAX_REFUSALS = 3;
const MIN_FREE_BYTES = 1.0 * 1024 ** 3;

const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
const cache = JSON.parse(readFileSync(CACHE, 'utf8'));
cache.enwiki ??= {};
cache.resolved ??= {};
const save = () => writeFileSync(CACHE, JSON.stringify(cache, null, 1) + '\n');

let last = 0;
let refusals = 0;
let requests = 0;
async function get(/** @type {string} */ url) {
  for (;;) {
    if (freemem() < MIN_FREE_BYTES) {
      save();
      console.error(`paused: ${(freemem() / 1024 ** 3).toFixed(2)} GB free (< 1.0 GB)`);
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
      console.error(`stopping after ${MAX_REFUSALS} refusals in a row`);
      process.exit(2);
    }
    await sleep(refusedFor * 1000);
  }
}

const yearOf = (/** @type {string} */ time) => {
  const m = /^([+-])(\d+)-/.exec(time);
  return m ? (m[1] === '-' ? -Number(m[2]) : Number(m[2])) : null;
};

/** @type {Record<string, string[]>} */
const suggested = {
  ...JSON.parse(readFileSync(TITLES, 'utf8')),
  ...Object.fromEntries(
    Object.entries(existsSync(RUNNERS) ? JSON.parse(readFileSync(RUNNERS, 'utf8')) : {}).map(
      ([k, v]) => [`runner:${k}`, v],
    ),
  ),
};
const titles = [
  ...new Set(
    Object.entries(suggested)
      .filter(([k]) => !k.startsWith('_'))
      .flatMap(([, v]) => v),
  ),
].filter((t) => !(t in cache.enwiki));
console.log(`${titles.length} titles to resolve`);
for (let i = 0; i < titles.length; i += 50) {
  const batch = titles.slice(i, i + 50);
  const url = `https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: 'query', titles: batch.join('|'), redirects: '1', prop: 'pageprops', ppprop: 'wikibase_item', format: 'json', formatversion: '2' })}`;
  const json = await get(url);
  if (!json) continue;
  /** @type {Map<string, string>} */ const to = new Map();
  for (const n of json.query?.normalized ?? []) to.set(n.from, n.to);
  for (const r of json.query?.redirects ?? []) to.set(r.from, r.to);
  const follow = (/** @type {string} */ t) => {
    let x = t;
    for (let k = 0; k < 3 && to.has(x); k++) x = /** @type {string} */ (to.get(x));
    return x;
  };
  /** @type {Map<string, string|null>} */ const page = new Map();
  for (const p of json.query?.pages ?? []) page.set(p.title, p.pageprops?.wikibase_item ?? null);
  for (const t of batch) cache.enwiki[t] = page.get(follow(t)) ?? null;
  save();
}

const qids = [...new Set(Object.values(cache.enwiki).filter(Boolean))].filter(
  (q) => !(/** @type {string} */ (q) in cache.resolved),
);
console.log(`${qids.length} items to fetch`);
for (let i = 0; i < qids.length; i += 50) {
  const ids = qids.slice(i, i + 50);
  const url = `https://www.wikidata.org/w/api.php?${new URLSearchParams({ action: 'wbgetentities', ids: ids.join('|'), props: 'labels|descriptions|sitelinks|claims', languages: 'en|ar', format: 'json' })}`;
  const json = await get(url);
  if (!json) continue;
  for (const [id, e] of Object.entries(json.entities ?? {})) {
    /** @type {any} */ const ent = e;
    const claims = ent.claims ?? {};
    /** @type {Record<string, number[]>} */ const dates = {};
    for (const p of ['P585', 'P580', 'P582', 'P571', 'P576', 'P569', 'P570', 'P577']) {
      const ys = (claims[p] ?? [])
        .filter((/** @type {any} */ c) => c.rank !== 'deprecated' && c.mainsnak?.datavalue)
        .map((/** @type {any} */ c) => yearOf(c.mainsnak.datavalue.value.time))
        .filter((/** @type {number|null} */ y) => y !== null);
      if (ys.length) dates[p] = ys;
    }
    cache.resolved[id] = {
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
  `done: ${Object.keys(cache.enwiki).length} titles, ${Object.keys(cache.resolved).length} items, ${requests} requests this run`,
);
