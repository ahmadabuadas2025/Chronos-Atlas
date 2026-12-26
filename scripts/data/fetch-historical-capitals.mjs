// @ts-check
/**
 * Historical capitals of the 10 deep-dive countries → data/historical_capitals.json.
 *
 * The list (which cities count) is the owner's (phase 10 decisions) plus well-known seats of
 * government; every place is resolved through its English Wikipedia article to a Wikidata
 * item, which gives the coordinates (P625), the Arabic label and the "capital of" claims
 * (P1376, kept as evidence: `capital_of`). A city without P1376 is still listed but warned
 * about, so a reviewer can check it. Used by build-countries.mjs: a polity whose territory
 * holds one of these points while it was a capital is a ruling period of the country, whatever
 * its share of the area.
 *
 * When it was a capital (`capital_periods`, envelope `capital_from` / `capital_to`; owner's
 * decision 2026-12-26), from Wikidata: every "capital of" (P1376) claim of the city and every
 * "capital" (P36) claim naming it, also through the items of its older names (Chang'an for
 * Xi'an, Constantinople for Istanbul: `ALIASES`), kept only when the other end is a state (not
 * a province); the span is the claim's start/end qualifiers (P580/P582), else the state's
 * inception/dissolution (P571/P576). `EXCLUDE` drops claims whose span is wrong for the city.
 * Sites with no such claim take cited periods from `EXTRA`. A city without any period never
 * counts as a capital.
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
  irn: [
    'Susa',
    'Persepolis',
    'Pasargadae',
    'Ecbatana',
    'Isfahan',
    'Tabriz',
    'Qazvin',
    'Shiraz',
    'Tehran',
  ],
  sau: ['Mecca', 'Medina', 'Diriyah', 'Riyadh'],
  syr: ['Damascus', 'Aleppo', 'Raqqa', 'Mari, Syria', 'Ebla', 'Palmyra'],
  tur: ['Istanbul', 'Hattusa', 'Bursa', 'Edirne', 'Konya', 'Sardis', 'Ankara'],
  chn: ["Xi'an", 'Luoyang', 'Nanjing', 'Kaifeng', 'Hangzhou', 'Anyang', 'Beijing'],
  ind: ['Delhi', 'Pataliputra', 'Agra', 'Kannauj', 'Vijayanagara', 'Kolkata'],
  ita: ['Rome', 'Ravenna', 'Milan', 'Turin', 'Florence', 'Naples', 'Palermo'],
  mex: ['Teotihuacan', 'Tula (Mesoamerican site)', 'Monte Albán', 'Tenochtitlan', 'Mexico City'],
};

/** Capital id → Wikidata items of the same site under older names. */
const ALIASES = {
  'chn-xi-an': ['Q6501000'], // Chang'an
  'chn-kaifeng': ['Q7223839'], // Bianjing
  'chn-anyang': ['Q464904'], // Yinxu
  'chn-beijing': ['Q4515514', 'Q101186473', 'Q7334692'], // Zhongdu, Khanbaliq, Shuntian Fu
  'tur-istanbul': ['Q16869', 'Q23725'], // Constantinople, Byzantium
  'egy-cairo': ['Q4119512'], // al-Qaṭāʾiʿ
  'ind-delhi': ['Q3242297'], // Shahjahanabad
  'ind-agra': ['Q179046'], // Fatehpur Sikri (the Mughal court beside Agra)
  'chn-nanjing': ['Q1330294'], // Jiankang
};

/** "Capital" claims dropped, by the state's QID: their span is wrong for the city. */
const EXCLUDE = {
  // "Chinese Empire" (221 BCE–1912) would make Beijing a capital from 221 BCE.
  Q12060881: 'the whole imperial era, not Beijing',
  Q1194329: 'a micronation (Nova Roma), not a state',
  Q124003554: 'Medo-Persia has no end date, so Susa would stay a capital to 2026',
  Q83311: '"Persian Empire" spans 550 BCE–1979; Tehran is capital only from the Qajars',
  Q11696332: '"Medieval Egypt" has no end date (Fustat was abandoned in the 12th century)',
  Q2429253: 'its span starts at the 1999 founding of the group, not its 2014–17 hold on Raqqa',
  Q1356: 'West Bengal is a province of India, not a state',
  Q12557: 'the Mongol Empire from 1206; Beijing is capital from the Yuan (Khanbaliq)',
};

/** The same, for one city only (the claim is right elsewhere). */
const EXCLUDE_FOR = {
  // The Abbasid Caliphate (750–1258) had Baghdad; Cairo held the later caliphs (Q5740166).
  'egy-cairo': { Q12536: 'the Abbasid Caliphate of Baghdad, not the Cairo caliphate' },
};

/**
 * Cited capital periods for sites with no Wikidata claim (English Wikipedia, revision cited).
 * `polity_ids`: the polities the source names as ruling from the city then; build-countries
 * counts them even when their coarse Cliopatria shape misses the point.
 * @type {Record<string, { start: number; end: number; of: string; detail: string; polity_ids?: string[] }[]>}
 */
const EXTRA = {
  'egy-avaris': [
    {
      start: -1785,
      end: -1580,
      of: 'Hyksos rule in Lower Egypt',
      detail:
        'en.wikipedia "Avaris", oldid 1391551564: infobox "Capital of Egypt 1785 BC – 1580 BC"; en.wikipedia "Hyksos", oldid 1388717328: "Their capital city was Avaris" (Ilin-Tomich 2016, p. 7)',
      polity_ids: ['hyksos', 'fifteenth-dynasty-of-egypt'],
    },
  ],
  // Wikidata names Cairo under Muhammad Ali (1805–67) only as a province's seat.
  'egy-cairo': [
    {
      start: 1805,
      end: 1953,
      of: 'Muhammad Ali dynasty',
      detail:
        'en.wikipedia "Ottoman Egypt" (Egypt Eyalet), oldid 1392438933: infobox capital Cairo, 1517–1914; en.wikipedia "Muhammad Ali dynasty", oldid 1392987832: "Ruling dynasty of Egypt and Sudan from 1805 to 1953"',
      polity_ids: ['muhammad-ali-dynasty'],
    },
  ],
  'mex-tula': [
    {
      start: 900,
      end: 1150,
      of: 'Toltec state',
      detail:
        'en.wikipedia "Tula (Mesoamerican site)", oldid 1391581977: "reached its height between 900 and 1150", "as the capital of the Toltec Empire"',
    },
  ],
  'mex-monte-alban': [
    {
      start: -100,
      end: 500,
      of: 'Zapotec polity',
      detail:
        'en.wikipedia "Monte Albán", oldid 1391549496: capital "by the Terminal Formative (c. 100 BC – AD 200)" and "of a major regional polity" in Monte Albán IIIA (c. CE 200–500)',
    },
  ],
  'chn-hangzhou': [
    {
      start: 907,
      end: 978,
      of: 'Wuyue',
      detail:
        'en.wikipedia "Hangzhou", oldid 1393055524: "first the capital of the Wuyue Kingdom from 907 to 978"',
    },
    {
      start: 1138,
      end: 1276,
      of: 'Southern Song',
      detail: 'en.wikipedia "Hangzhou", oldid 1393055524: "the Southern Song dynasty (1138–1276)"',
    },
  ],
  // City-states: the seat of their own kingdom for the city's whole span (Wikidata P571/P576).
  'syr-mari': [
    {
      start: -2900,
      end: -1758,
      of: 'kingdom of Mari',
      detail: 'Wikidata Q244762 P571/P576 (a city-state, seat of its own kingdom)',
    },
  ],
  'syr-ebla': [
    {
      start: -2999,
      end: -2239,
      of: 'kingdom of Ebla',
      detail: 'Wikidata Q5743 P571/P576 (a city-state, seat of its own kingdom)',
    },
  ],
  'mex-teotihuacan': [
    {
      start: -179,
      end: 750,
      of: 'Teotihuacan',
      detail: 'Wikidata Q172613 P571/P576 (seat of its own state)',
    },
  ],
};

/** Calendar year from a WDQS time literal (XSD 1.1: 0000 = 1 BCE), never 0. */
function yearOf(/** @type {string | undefined} */ v) {
  const m = v?.match(/^(-?)(\d+)-/);
  if (!m) return null;
  const astro = (m[1] ? -1 : 1) * Number(m[2]);
  return astro <= 0 ? astro - 1 : astro;
}

/** States (not provinces) for which `cities` (QIDs) were capital, with the span. */
async function capitalClaims(/** @type {string[]} */ cities) {
  const q = `SELECT DISTINCT ?city ?pol ?polLabel ?s ?e ?ps ?pe WHERE {
    VALUES ?city { ${cities.map((c) => 'wd:' + c).join(' ')} }
    { ?city p:P1376 ?st . ?st ps:P1376 ?pol . } UNION { ?pol p:P36 ?st . ?st ps:P36 ?city . }
    OPTIONAL { ?st pq:P580 ?s } OPTIONAL { ?st pq:P582 ?e }
    OPTIONAL { ?pol wdt:P571 ?ps } OPTIONAL { ?pol wdt:P576 ?pe }
    FILTER EXISTS { ?pol wdt:P31/wdt:P279* ?k . VALUES ?k { wd:Q3024240 wd:Q7275 wd:Q6256 wd:Q48349
      wd:Q417175 wd:Q133311 wd:Q1250464 wd:Q3624078 wd:Q11514315 wd:Q1637706 wd:Q164950 } }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
  }`;
  const res = await fetch('https://query.wikidata.org/sparql', {
    method: 'POST',
    headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'query=' + encodeURIComponent(q),
  });
  if (!res.ok) throw new Error(`Wikidata: ${res.status}`);
  /** @type {Map<string, { start: number; end: number; of: string; detail: string }[]>} */
  const out = new Map();
  for (const b of (await res.json()).results.bindings) {
    const pol = b.pol.value.split('/').pop();
    if (pol in EXCLUDE) continue;
    const [ps, pe] = [yearOf(b.ps?.value), yearOf(b.pe?.value)];
    // A claim's qualifiers are clamped to the state's own lifetime (Kaifeng's Northern Song
    // claim reads "168" for 960).
    let start = yearOf(b.s?.value) ?? ps;
    if (start !== null && ps !== null && start < ps) start = ps;
    let end = yearOf(b.e?.value) ?? pe ?? (b.ps || b.s ? 2026 : null);
    if (end !== null && pe !== null && end > pe) end = pe;
    if (start === null || end === null || end < start) continue;
    const city = b.city.value.split('/').pop();
    const list = out.get(city) ?? [];
    const how = b.s || b.e ? 'P580/P582 on the claim' : `${pol} P571/P576`;
    list.push({
      start,
      end: Math.min(end, 2026),
      of: b.polLabel.value,
      detail: `Wikidata ${city} ↔ ${pol} (${how})`,
    });
    out.set(city, list);
  }
  return out;
}

/** Sorted, de-duplicated periods; the envelope gives capital_from / capital_to. */
function tidy(/** @type {{ start: number; end: number; of: string; detail: string }[]} */ ps) {
  const seen = new Set();
  return ps
    .filter((p) => {
      const k = `${p.start}|${p.end}|${p.of}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((a, b) => a.start - b.start || a.end - b.end || a.of.localeCompare(b.of));
}

const UA = {
  'User-Agent': 'chronos-atlas-data-script/0.1',
  Accept: 'application/sparql-results+json',
};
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
  const items = new Map();
  for (const [, list] of Object.entries(CAPITALS))
    for (const title of list) {
      const b = byTitle.get(title);
      if (b) items.set(title, b.item.value.split('/').pop());
    }
  const claims = await capitalClaims([
    ...new Set([...items.values(), ...Object.values(ALIASES).flat()]),
  ]);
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
      const qid = b.item.value.split('/').pop();
      const skip = /** @type {Record<string, Record<string, string>>} */ (EXCLUDE_FOR)[id] ?? {};
      const periods = tidy([
        ...[qid, .../** @type {Record<string, string[]>} */ (ALIASES[id] ?? [])]
          .flatMap((q) => claims.get(q) ?? [])
          .filter((c) => !Object.keys(skip).some((k) => c.detail.includes(`↔ ${k} `))),
        ...(EXTRA[id] ?? []).map((e) => ({ ...e, detail: e.detail })),
      ]).map((p) => ({
        start: p.start,
        end: p.end,
        of: p.of,
        ...('polity_ids' in p && p.polity_ids ? { polity_ids: p.polity_ids } : {}),
        source: EXTRA[id]?.some((e) => e.detail === p.detail && !p.detail.startsWith('Wikidata'))
          ? { source_id: 'wikipedia', detail: p.detail }
          : { source_id: 'wikidata', detail: p.detail },
      }));
      if (!periods.length) console.warn(`  ${id}: no capital period: it will never count`);
      const rec = {
        id,
        iso,
        name: {
          en: title.replace(/ \(.*\)$|, .*$/, ''),
          ar: b.ar?.value ?? null,
          ar_reviewed: false,
        },
        wikidata_qid: b.item.value.split('/').pop(),
        lon,
        lat,
        capital_of: capitalOf,
        capital_from: periods.length ? Math.min(...periods.map((p) => p.start)) : null,
        capital_to: periods.length ? Math.max(...periods.map((p) => p.end)) : null,
        capital_periods: periods,
        created_by: 'agent',
        agent_model: 'claude-opus-5-5',
        verified_by: null,
        review_status: 'draft',
        updated_at: today,
        certainty:
          periods.length && periods.every((p) => p.source.source_id === 'wikipedia')
            ? 'low'
            : 'high',
        source_ids: [
          'wikidata',
          ...(periods.some((p) => p.source.source_id === 'wikipedia') ? ['wikipedia'] : []),
        ],
      };
      const o = old.get(id);
      const same =
        o && JSON.stringify({ ...o, updated_at: 0 }) === JSON.stringify({ ...rec, updated_at: 0 });
      out.push(same ? o : rec);
    }
  writeFileSync(path, JSON.stringify(out, null, 2) + '\n');
  console.log(`historical capitals: ${out.length} places`);
}

await main();
