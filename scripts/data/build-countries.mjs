// @ts-check
/**
 * Everything the country view needs for the 10 deep-dive countries (lib/countries.ts):
 *
 * - Modern borders: Natural Earth 1:50m admin-0 (public domain, de facto "default" view),
 *   simplified into public/data/countries/<iso>.json.
 * - Modern capital (Natural Earth populated places, FEATURECLA "Admin-0 capital") and bbox:
 *   lib/country/countries.generated.json.
 * - Rivers: Natural Earth 1:50m river centrelines into public/data/base/rivers-50m.json.
 * - Ruling periods: Cliopatria rows covering ≥ 15% of the modern area or holding one of the
 *   country's capitals (scripts/data/cliopatria.mjs → countryPeriods) into data/country_periods.json.
 * - Population: Our World in Data historical population per modern country (HYDE 3.3 to 1799,
 *   Gapminder to 1949, UN WPP from 1950; CC BY 4.0) into data/stats.json.
 * - Languages: Wikidata P37 (official language) of the ruling polities into
 *   data/polities.json `languages`.
 *
 * Records that do not change keep their `updated_at`.
 *
 *   node scripts/data/build-countries.mjs
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { countryPeriods, ensureRaw, keepDates, loadRows, ROOT } from './cliopatria.mjs';
import { countryCoverage } from './country-coverage.mjs';

const ISO = ['egy', 'irq', 'irn', 'sau', 'syr', 'tur', 'chn', 'ind', 'ita', 'mex'];
const NE = join(ROOT, 'data', 'raw', 'ne');
const NE_URL = 'https://naciscdn.org/naturalearth/50m';
const NE_FILES = {
  countries: 'cultural/ne_50m_admin_0_countries',
  places: 'cultural/ne_50m_populated_places',
  rivers: 'physical/ne_50m_rivers_lake_centerlines',
};
const OWID = join(ROOT, 'data', 'raw', 'owid', 'population-countries.csv');
const OWID_URL = `https://ourworldindata.org/grapher/population.csv?country=${ISO.map((i) => `~${i.toUpperCase()}`).join('')}&v=1&csvType=full&useColumnShortNames=true`;
const UA = { 'user-agent': 'chronos-atlas-data-script/0.1 (open-source history atlas)' };
const TODAY = new Date().toISOString().slice(0, 10);
const AGENT = {
  created_by: 'agent',
  agent_model: 'claude-opus-5-5',
  verified_by: null,
  review_status: 'draft',
  updated_at: TODAY,
};
const mapshaper = join(ROOT, 'node_modules', 'mapshaper', 'bin', 'mapshaper');
const ms = (/** @type {string[]} */ args) =>
  execFileSync(process.execPath, [mapshaper, ...args], { stdio: ['ignore', 'ignore', 'inherit'] });
const readJson = (/** @type {string} */ f) => JSON.parse(readFileSync(f, 'utf8'));
const writeJson = (/** @type {string} */ f, /** @type {unknown} */ v) =>
  writeFileSync(f, JSON.stringify(v, null, 2) + '\n');

/** Keep `updated_at` when nothing else changed. */

async function shapefile(/** @type {keyof typeof NE_FILES} */ key) {
  const name = NE_FILES[key].split('/')[1];
  const dir = join(NE, name);
  const shp = join(dir, `${name}.shp`);
  if (existsSync(shp)) return shp;
  mkdirSync(dir, { recursive: true });
  const res = await fetch(`${NE_URL}/${NE_FILES[key]}.zip`, { headers: UA });
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  const zip = join(dir, `${name}.zip`);
  writeFileSync(zip, Buffer.from(await res.arrayBuffer()));
  try {
    execFileSync('unzip', ['-o', '-q', zip, '-d', dir]);
  } catch {
    execFileSync('tar', ['-xf', zip, '-C', dir]);
  }
  return shp;
}

function bboxOf(/** @type {any} */ geometry) {
  let [w, s, e, n] = [180, 90, -180, -90];
  const walk = (/** @type {any} */ c) => {
    if (typeof c[0] === 'number') {
      w = Math.min(w, c[0]);
      e = Math.max(e, c[0]);
      s = Math.min(s, c[1]);
      n = Math.max(n, c[1]);
    } else c.forEach(walk);
  };
  walk(geometry.coordinates);
  return [w, s, e, n].map((x) => Math.round(x * 1000) / 1000);
}

async function main() {
  const tmp = join(ROOT, 'data', 'raw', 'ne', '_out');
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  const filter = `[${ISO.map((i) => `'${i.toUpperCase()}'`).join(',')}].includes(ADM0_A3)`;

  // Borders, one file per country.
  ms([
    await shapefile('countries'),
    '-filter',
    filter,
    '-simplify',
    '20%',
    'keep-shapes',
    '-filter-fields',
    'ADM0_A3',
    '-split',
    'ADM0_A3',
    '-o',
    tmp + '/',
    'format=geojson',
    'precision=0.001',
  ]);
  const outDir = join(ROOT, 'public', 'data', 'countries');
  mkdirSync(outDir, { recursive: true });
  /** @type {Record<string, any>} */
  const meta = {};
  for (const f of readdirSync(tmp)) {
    const gj = readJson(join(tmp, f));
    const iso = String(gj.features[0].properties.ADM0_A3).toLowerCase();
    if (!ISO.includes(iso) || gj.features.length !== 1) throw new Error(`unexpected ${f}`);
    writeFileSync(join(outDir, `${iso}.json`), JSON.stringify(gj));
    meta[iso] = { bbox: bboxOf(gj.features[0].geometry) };
  }

  // Modern capitals.
  const placesOut = join(tmp, 'capitals.json');
  ms([
    await shapefile('places'),
    '-filter',
    `FEATURECLA === 'Admin-0 capital' && ${filter}`,
    '-filter-fields',
    'ADM0_A3,NAME',
    '-o',
    placesOut,
    'format=geojson',
    'precision=0.0001',
  ]);
  for (const f of readJson(placesOut).features) {
    const iso = String(f.properties.ADM0_A3).toLowerCase();
    const [lon, lat] = f.geometry.coordinates;
    meta[iso].capital = { name: f.properties.NAME, lon, lat };
  }
  for (const iso of ISO) if (!meta[iso]?.capital) throw new Error(`${iso}: no border or capital`);
  const sorted = Object.fromEntries(ISO.map((i) => [i, meta[i]]));
  writeJson(join(ROOT, 'lib', 'country', 'countries.generated.json'), sorted);

  // Rivers (country view only).
  ms([
    await shapefile('rivers'),
    '-filter',
    "featurecla === 'River'",
    '-simplify',
    '25%',
    '-filter-fields',
    'name',
    '-o',
    join(ROOT, 'public', 'data', 'base', 'rivers-50m.json'),
    'format=geojson',
    'precision=0.01',
  ]);
  rmSync(tmp, { recursive: true, force: true });

  // Ruling periods.
  await ensureRaw();
  const rows = loadRows();
  const polities = readJson(join(ROOT, 'data', 'polities.json'));
  const polityById = new Map(polities.map((/** @type {any} */ p) => [p.id, p]));
  const periodsPath = join(ROOT, 'data', 'country_periods.json');
  // Polities covering ≥ 15% of the modern country's area or holding one of its capitals
  // (data/historical_capitals.json, the modern capital included) while it was a capital
  // (its capital_periods; owner's decision 2026-12-26). turf, cached.
  const capitalRecords = readJson(join(ROOT, 'data', 'historical_capitals.json'));
  const capitals = capitalRecords.map(({ id, iso, lon, lat }) => ({ id, iso, lon, lat }));
  /** @type {Map<string, { start: number; end: number }[]>} */
  const capitalPeriods = new Map(capitalRecords.map((c) => [c.id, c.capital_periods]));
  // Sourced links (`polity_ids` on a capital period): counted even when the polity's coarse
  // shape misses the point (Avaris for the Hyksos).
  /** @type {{ iso: string; id: string; polity: string; start: number; end: number }[]} */
  const linked = capitalRecords.flatMap((/** @type {any} */ c) =>
    c.capital_periods.flatMap((/** @type {any} */ p) =>
      (p.polity_ids ?? []).map((/** @type {string} */ polity) => ({
        iso: c.iso,
        id: c.id,
        polity,
        start: p.start,
        end: p.end,
      })),
    ),
  );
  const linkedHolds = (/** @type {string} */ iso, /** @type {any} */ r) =>
    linked
      .filter(
        (l) => l.iso === iso && l.polity === r.polityId && l.start <= r.end && r.start <= l.end,
      )
      .map((l) => l.id);
  const whileCapital = (
    /** @type {{ start: number; end: number }} */ r,
    /** @type {string} */ id,
  ) => (capitalPeriods.get(id) ?? []).some((p) => p.start <= r.end && r.start <= p.end);
  const { shares, holds } = await countryCoverage(rows, ISO, capitals);
  const periods = ISO.flatMap((iso) =>
    countryPeriods(
      rows,
      iso,
      (r) => shares.get(iso)?.get(r.id) ?? 0,
      (id) => polityById.get(id)?.name,
      AGENT,
      (r) => [
        ...new Set([
          ...(holds.get(iso)?.get(r.id) ?? []).filter((id) => whileCapital(r, id)),
          ...linkedHolds(iso, r),
        ]),
      ],
    ),
  );
  writeJson(periodsPath, keepDates(periods, readJson(periodsPath)));

  // Population per modern country.
  if (!existsSync(OWID)) {
    const res = await fetch(OWID_URL, { headers: UA });
    if (!res.ok) throw new Error(`OWID: ${res.status}`);
    writeFileSync(OWID, await res.text());
  }
  const [header, ...lines] = readFileSync(OWID, 'utf8').trim().split(/\r?\n/);
  const col = (/** @type {string} */ k) => (header ?? '').split(',').indexOf(k);
  const [cCode, cYear] = [col('code'), col('year')];
  const cVal = (header ?? '').split(',').length - 1;
  const pop = lines
    .map((l) => l.split(','))
    .filter((c) => ISO.includes(String(c[cCode]).toLowerCase()))
    .map((c) => ({
      iso: String(c[cCode]).toLowerCase(),
      year: Number(c[cYear]),
      value: Number(c[cVal]),
    }))
    .filter((r) => r.year >= -5000 && r.year <= 2023 && Number.isFinite(r.value))
    .map(({ iso, year, value }) => {
      const y = year === 0 ? 1 : year; // the source's year 0 (HYDE) is 1 CE here: no year 0
      return {
        id: `population-${iso}-${y < 0 ? `${-y}bce` : y}`,
        metric: 'population',
        scope: { kind: 'country', id: iso },
        at: { kind: 'point', at: { year: y } },
        value,
        range: null,
        unit: 'people',
        method: 'estimated',
        ...AGENT,
        certainty: year < 1800 ? 'low' : year < 1950 ? 'medium' : 'high',
        source_ids: ['owid-population'],
      };
    });
  const statsPath = join(ROOT, 'data', 'stats.json');
  const stats = readJson(statsPath);
  const isCountryPop = (/** @type {any} */ s) =>
    s.metric === 'population' && s.scope.kind === 'country';
  writeJson(statsPath, [
    ...stats.filter((/** @type {any} */ s) => !isCountryPop(s)),
    ...keepDates(pop, stats.filter(isCountryPop)),
  ]);

  // Official languages (Wikidata P37) of the ruling polities.
  const ids = [...new Set(periods.map((p) => p.polity_id))];
  const qids = ids.map((id) => polityById.get(id)?.wikidata_qid).filter(Boolean);
  const cache = join(ROOT, 'data', 'raw', 'wd', 'polity-languages.json');
  /** @type {Record<string, { qid: string; en: string; ar: string | null }[]>} */
  let langs;
  if (existsSync(cache)) langs = readJson(cache);
  else {
    const q = `SELECT ?p ?l ?en ?ar WHERE { VALUES ?p { ${qids.map((x) => `wd:${x}`).join(' ')} } ?p wdt:P37 ?l .
      ?l rdfs:label ?en FILTER(lang(?en) = "en") OPTIONAL { ?l rdfs:label ?ar FILTER(lang(?ar) = "ar") } }`;
    const res = await fetch(
      `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`,
      { headers: UA },
    );
    if (!res.ok) throw new Error(`Wikidata: ${res.status}`);
    langs = {};
    for (const b of (await res.json()).results.bindings) {
      const p = b.p.value.split('/').pop();
      const l = { qid: b.l.value.split('/').pop(), en: b.en.value, ar: b.ar?.value ?? null };
      if (!(langs[p] ??= []).some((x) => x.qid === l.qid)) langs[p].push(l);
    }
    mkdirSync(join(ROOT, 'data', 'raw', 'wd'), { recursive: true });
    writeFileSync(cache, JSON.stringify(langs));
  }
  let withLang = 0;
  const nextPolities = polities.map((/** @type {any} */ p) => {
    const found =
      ids.includes(p.id) && p.wikidata_qid ? (langs[p.wikidata_qid] ?? []) : (p.languages ?? []);
    const languages = found
      .map((l) => ({
        qid: l.qid,
        name: 'name' in l ? l.name : { en: l.en, ar: l.ar, ar_reviewed: false },
      }))
      .sort((a, b) => a.qid.localeCompare(b.qid));
    if (languages.length) withLang++;
    // A new or changed language list is a content change (keepDates restores the date when
    // nothing changed); an empty list is only the schema default.
    const next = { ...p, languages, ...(languages.length ? { updated_at: TODAY } : {}) };
    if (languages.length && !next.source_ids.includes('wikidata'))
      next.source_ids = [...next.source_ids, 'wikidata'];
    return next;
  });
  writeJson(join(ROOT, 'data', 'polities.json'), keepDates(nextPolities, polities));

  const byIso = Object.fromEntries(ISO.map((i) => [i, periods.filter((p) => p.iso === i).length]));
  console.log(
    `periods ${JSON.stringify(byIso)}; population ${pop.length}; polities with a language ${withLang}`,
  );
}

await main();
