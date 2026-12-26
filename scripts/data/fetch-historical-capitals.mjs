// @ts-check
/**
 * Historical capitals of the 10 deep-dive countries → data/historical_capitals.json.
 *
 * The list (which cities count) is the owner's (phase 10 decisions) plus well-known seats of
 * government; every place is resolved through its English Wikipedia article to a Wikidata
 * item, which gives the coordinates (P625), the Arabic label and the "capital of" claims
 * (P1376, kept as evidence: `capital_of`). A city without P1376 is still listed but warned
 * about, so a reviewer can check it. Used by build-countries.mjs: a polity whose territory
 * holds one of these points is a ruling period of the country, whatever its share of the area.
 *
 * Run: node scripts/data/fetch-historical-capitals.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './cliopatria.mjs';

/** iso → English Wikipedia titles. */
export const CAPITALS = {
  egy: ['Memphis, Egypt', 'Thebes, Egypt', 'Alexandria', 'Avaris', 'Fustat', 'Cairo'],
  irq: ['Babylon', 'Nineveh', 'Assur', 'Ctesiphon', 'Baghdad', 'Samarra'],
  irn: ['Susa', 'Persepolis', 'Pasargadae', 'Ecbatana', 'Isfahan', 'Tabriz', 'Qazvin', 'Shiraz'],
  sau: ['Mecca', 'Medina', 'Diriyah', 'Riyadh'],
  syr: ['Damascus', 'Aleppo', 'Raqqa', 'Mari, Syria', 'Ebla', 'Palmyra'],
  tur: ['Istanbul', 'Hattusa', 'Bursa', 'Edirne', 'Konya', 'Sardis', 'Ankara'],
  chn: ["Xi'an", 'Luoyang', 'Nanjing', 'Kaifeng', 'Hangzhou', 'Anyang', 'Beijing'],
  ind: ['Delhi', 'Pataliputra', 'Agra', 'Kannauj', 'Vijayanagara', 'Kolkata'],
  ita: ['Rome', 'Ravenna', 'Milan', 'Turin', 'Florence', 'Naples', 'Palermo'],
  mex: ['Teotihuacan', 'Tula (Mesoamerican site)', 'Monte Albán', 'Tenochtitlan', 'Mexico City'],
};

const UA = { 'User-Agent': 'chronos-atlas-data-script/0.1', Accept: 'application/sparql-results+json' };
const slugify = (/** @type {string} */ s) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\(.*?\)|,.*$/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

async function main() {
  const titles = [...new Set(Object.values(CAPITALS).flat())];
  const q = `SELECT ?title ?item ?coord ?ar (GROUP_CONCAT(DISTINCT ?cap; separator=" ") AS ?caps) WHERE {
    VALUES ?title { ${titles.map((t) => JSON.stringify(t) + '@en').join(' ')} }
    ?article schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?title .
    OPTIONAL { ?item wdt:P625 ?coord }
    OPTIONAL { ?item rdfs:label ?ar FILTER(lang(?ar) = "ar") }
    OPTIONAL { ?item wdt:P1376 ?cap }
  } GROUP BY ?title ?item ?coord ?ar`;
  const res = await fetch('https://query.wikidata.org/sparql?query=' + encodeURIComponent(q), {
    headers: UA,
  });
  if (!res.ok) throw new Error(`Wikidata: ${res.status}`);
  /** @type {Map<string, any>} */
  const byTitle = new Map();
  for (const b of (await res.json()).results.bindings) {
    if (byTitle.has(b.title.value)) continue; // several coordinates: keep the first
    byTitle.set(b.title.value, b);
  }
  const path = join(ROOT, 'data', 'historical_capitals.json');
  /** @type {any[]} */
  let prev = [];
  try {
    prev = JSON.parse(readFileSync(path, 'utf8'));
  } catch {}
  const old = new Map(prev.map((r) => [r.id, r]));
  const today = new Date().toISOString().slice(0, 10);
  const out = [];
  for (const [iso, list] of Object.entries(CAPITALS))
    for (const title of list) {
      const b = byTitle.get(title);
      if (!b?.coord) throw new Error(`${iso}: no Wikidata item or coordinates for "${title}"`);
      const [lon, lat] = b.coord.value
        .match(/Point\(([-\d.]+) ([-\d.]+)\)/)
        .slice(1)
        .map((/** @type {string} */ n) => Math.round(Number(n) * 10000) / 10000);
      const capitalOf = b.caps.value ? b.caps.value.split(' ').map((u) => u.split('/').pop()) : [];
      if (!capitalOf.length) console.warn(`  ${iso} ${title}: no P1376 (capital of) on Wikidata`);
      const id = `${iso}-${slugify(title)}`;
      const rec = {
        id,
        iso,
        name: { en: title.replace(/ \(.*\)$|, .*$/, ''), ar: b.ar?.value ?? null, ar_reviewed: false },
        wikidata_qid: b.item.value.split('/').pop(),
        lon,
        lat,
        capital_of: capitalOf,
        created_by: 'agent',
        agent_model: 'claude-opus-5-5',
        verified_by: null,
        review_status: 'draft',
        updated_at: today,
        certainty: 'high',
        source_ids: ['wikidata'],
      };
      const o = old.get(id);
      const same = o && JSON.stringify({ ...o, updated_at: 0 }) === JSON.stringify({ ...rec, updated_at: 0 });
      out.push(same ? o : rec);
    }
  writeFileSync(path, JSON.stringify(out, null, 2) + '\n');
  console.log(`historical capitals: ${out.length} places`);
}

await main();
