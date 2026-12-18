// @ts-check
/**
 * Arabic labels of Wikidata items linked to Pleiades places (P1584, "Pleiades ID"), for the
 * map's place names. Wikidata is CC0. Writes data/raw/wd/pleiades-ar.json:
 *   { retrieved, query, labels: { "<pleiades id>": { qid, ar, en, p31: ["Q…"] } } }
 * `p31` (instance of) tells the ancient place itself from a modern city that took over the
 * Pleiades link: the importer uses the Arabic as the place's name only for the former.
 * Every label is unreviewed (shown with source "wikidata"; see docs/arabic-places-priority.md).
 *
 *   node scripts/data/fetch-pleiades-ar.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(ROOT, 'data', 'raw', 'wd', 'pleiades-ar.json');
const UA = 'chronos-atlas-data-script/0.1 (open-source history atlas)';
const QUERY = `SELECT ?item ?pid ?ar ?en (GROUP_CONCAT(DISTINCT ?cls; separator=" ") AS ?p31) WHERE {
  ?item wdt:P1584 ?pid .
  ?item rdfs:label ?ar . FILTER(LANG(?ar) = "ar")
  OPTIONAL { ?item rdfs:label ?en . FILTER(LANG(?en) = "en") }
  OPTIONAL { ?item wdt:P31 ?c . BIND(STRAFTER(STR(?c), "entity/") AS ?cls) }
} GROUP BY ?item ?pid ?ar ?en`;

const res = await fetch('https://query.wikidata.org/sparql', {
  method: 'POST',
  headers: {
    'User-Agent': UA,
    Accept: 'application/sparql-results+json',
    'Content-Type': 'application/x-www-form-urlencoded',
  },
  body: new URLSearchParams({ query: QUERY }),
});
if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
/** @type {{ results: { bindings: Record<string, { value: string }>[] } }} */
const json = await res.json();
/** @type {Record<string, { qid: string; ar: string; en?: string; p31: string[] }>} */
const labels = {};
let conflicts = 0;
for (const b of json.results.bindings) {
  const pid = b.pid?.value.trim();
  const qid = b.item?.value.split('/').pop();
  const ar = b.ar?.value.trim();
  const en = b.en?.value.trim();
  const p31 = (b.p31?.value ?? '').split(' ').filter(Boolean);
  if (!pid || !qid || !ar) continue;
  // One Pleiades place linked from several items: keep none rather than guess which is right.
  if (labels[pid] && labels[pid].qid !== qid) {
    labels[pid] = { qid: '', ar: '', p31: [] };
    conflicts++;
    continue;
  }
  labels[pid] = { qid, ar, ...(en ? { en } : {}), p31 };
}
for (const [k, v] of Object.entries(labels)) if (!v.qid) delete labels[k];
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(
  OUT,
  JSON.stringify(
    { retrieved: new Date().toISOString().slice(0, 10), query: QUERY, labels },
    null,
    1,
  ) + '\n',
);
console.log(
  `${Object.keys(labels).length} Pleiades places with an Arabic label (${conflicts} ambiguous, skipped)`,
);
