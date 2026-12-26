// @ts-check
/**
 * Trade routes and cities for the world map, from open, cited datasets only:
 *
 *   routes  Itiner-e 2024 (Roman roads, CC BY 4.0): main roads only, shown 300 BCE – 300 CE
 *           al-Ṯurayyā Gazetteer routes (CC BY 4.0): 9th–10th c., shown 800 – 1000 CE
 *           Pažout, Medieval roads of Bilād al-Šām (CC BY 4.0): 650 – 1517 CE, by period
 *   cities  Pleiades (CC BY 3.0): settlements with dated locations
 *           al-Ṯurayyā toponyms (CC BY 4.0), Pažout sites (CC BY 4.0)
 *           Reba, Reitsma & Seto, Historical Urban Population (NASA SEDAC), when the owner has
 *           put the file in data/raw/sedac/ (see SEDAC_CERTAINTY below)
 *
 *   npm run data:import:overlays
 *
 * Output (committed, small): public/data/overlays/manifest.json + one GeoJSON file per pack
 * (dataset group × zoom range). Feature props: n name, a Arabic name (omitted if none),
 * s/e first/last year shown, c certainty (0 low, 1 medium, 2 high), d dataset key, t type.
 * Silk Road and Indian Ocean routes are deliberately absent: no sourced dataset yet.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './cliopatria.mjs';
import {
  chain,
  fromWorldMercator,
  noYearZero,
  parseCsv,
  parseUrbanCsv,
  quantize,
  simplify,
} from './overlay-lib.mjs';

const RAW = join(ROOT, 'data', 'raw');
const OUT = join(ROOT, 'public', 'data', 'overlays');
const TODAY = new Date().toISOString().slice(0, 10);
const AGENT = {
  created_by: 'agent',
  agent_model: 'claude-opus-5-5',
  verified_by: null,
  review_status: 'draft',
  updated_at: TODAY,
};

/** Pinned downloads (Zenodo publishes md5 checksums). GitHub/Pleiades files are hashed on use. */
const DOWNLOADS = {
  itinere: {
    dir: 'itinere',
    files: [
      {
        name: 'itinere_roads.geojson',
        url: 'https://zenodo.org/records/17122148/files/itinere_roads.geojson?download=1',
        md5: '1316a6aa975b5e3db2e3c9e90fb3714b',
      },
    ],
  },
  pazout: {
    dir: 'pazout',
    files: ['early_islamic', 'middle_islamic', 'early_mamluk', 'late_mamluk'].flatMap((p) =>
      ['roads', 'sites'].map((k) => ({
        name: `${p}_${k}.geojson`,
        url: `https://zenodo.org/records/21981430/files/${p}_${k}.geojson?download=1`,
        md5: null,
      })),
    ),
  },
  thurayya: {
    dir: 'thurayya',
    files: ['routes.json', 'places.geojson'].map((n) => ({
      name: n,
      url: `https://raw.githubusercontent.com/althurayya/althurayya.github.io/master/master/${n}`,
      md5: null,
    })),
  },
};

const PAZOUT_PERIODS = /** @type {const} */ ([
  ['early_islamic', 650, 950, ['umayyad', 'abbasid']],
  ['middle_islamic', 950, 1250, ['fatimid', 'ayyubidCru']],
  ['early_mamluk', 1250, 1350, ['mamluk']],
  ['late_mamluk', 1350, 1517, ['mamluk']],
]);

/**
 * How the SEDAC file's "Certainty" codes map to our certainty. Left empty on purpose: the
 * meaning of each code must be read from the dataset's own documentation before import.
 * @type {Record<string, 0 | 1 | 2>}
 */
const SEDAC_CERTAINTY = {};

export const SOURCES = [
  {
    id: 'itinere',
    kind: 'dataset',
    title: 'A High-Resolution Dataset of Roads of the Roman Empire: Itiner-e static version 2024',
    authors: ['de Soto, P.', 'Pažout, A.', 'Brughmans, T.', 'et al.'],
    year: 2025,
    publisher: 'Zenodo',
    url: 'https://zenodo.org/records/17122148',
    doi: '10.5281/zenodo.17122148',
    license: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
    version: '1.3',
    accessed: 2026,
    ...AGENT,
  },
  {
    id: 'althurayya',
    kind: 'dataset',
    title:
      'al-Ṯurayyā Gazetteer: toponyms and route sections georeferenced from G. Cornu, Atlas du monde arabo-islamique à l’époque classique (IXe–Xe siècles)',
    authors: ['Seydi, M.', 'Romanov, M.', 'al-Ṯurayyā Gazetteer contributors'],
    year: null,
    publisher: 'al-Ṯurayyā Gazetteer Project',
    url: 'https://github.com/althurayya/althurayya.github.io',
    doi: null,
    license: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
    version: 'master (GitHub)',
    accessed: 2026,
    ...AGENT,
  },
  {
    id: 'pazout-levant-roads',
    kind: 'dataset',
    title: 'Geospatial data for the Medieval road system in the Levant (Bilād al-Šām)',
    authors: ['Pažout, A.'],
    year: 2026,
    publisher: 'Zenodo (data paper: Journal of Open Archaeology Data 14, 23, doi:10.5334/joad.231)',
    url: 'https://zenodo.org/records/21981430',
    doi: '10.5281/zenodo.21904951',
    license: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
    version: '1.1',
    accessed: 2026,
    ...AGENT,
  },
  {
    id: 'pleiades',
    kind: 'database',
    title: 'Pleiades: a gazetteer of past places',
    authors: ['Pleiades contributors'],
    year: null,
    publisher: 'Institute for the Study of the Ancient World, NYU; Ancient World Mapping Center',
    url: 'https://pleiades.stoa.org/',
    doi: '10.5281/zenodo.1193921',
    license: { name: 'CC BY 3.0', url: 'https://creativecommons.org/licenses/by/3.0/' },
    version: 'GIS data export',
    accessed: 2026,
    ...AGENT,
  },
];

const SEDAC_SOURCE = {
  id: 'reba-urban-population',
  kind: 'dataset',
  title: 'Historical Urban Population: 3700 BC – AD 2000, Version 1.00',
  authors: ['Reba, M. L.', 'Reitsma, F.', 'Seto, K. C.'],
  year: 2018,
  publisher: 'NASA Socioeconomic Data and Applications Center (SEDAC)',
  url: 'https://doi.org/10.7927/H4ZG6QBX',
  doi: '10.7927/H4ZG6QBX',
  license: {
    name: 'Openly shared, without restriction (EOSDIS Data Use and Citation Guidance)',
    url: 'https://www.earthdata.nasa.gov/engage/open-data-services-software-policies/data-use-guidance',
  },
  version: '1.00',
  accessed: 2026,
  ...AGENT,
};

/* ---------------- download + hashing ---------------- */

async function ensureDownloads() {
  for (const { dir, files } of Object.values(DOWNLOADS)) {
    mkdirSync(join(RAW, dir), { recursive: true });
    for (const f of files) {
      const path = join(RAW, dir, f.name);
      if (!existsSync(path)) {
        console.log(`downloading ${f.url}`);
        const res = await fetch(f.url, { headers: { 'User-Agent': 'chronos-atlas-data-script' } });
        if (!res.ok) throw new Error(`${f.url}: ${res.status}`);
        writeFileSync(path, Buffer.from(await res.arrayBuffer()));
      }
      if (f.md5) {
        const got = createHash('md5').update(readFileSync(path)).digest('hex');
        if (got !== f.md5) throw new Error(`${path}: md5 ${got}, expected ${f.md5}`);
      }
    }
  }
  if (!existsSync(join(RAW, 'pleiades', 'data', 'gis', 'places.csv')))
    throw new Error(
      'Pleiades GIS export missing: download https://atlantides.org/downloads/pleiades/gis/pleiades_gis_data.zip and unzip it into data/raw/pleiades/',
    );
}

function sha256(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

/* ---------------- routes ---------------- */

const CERT = { Certain: 2, Conjectured: 1, Hypothetical: 0, High: 2, Medium: 1, Low: 0 };

/** @typedef {{ points: number[][], n: string, s: number, e: number, c: number, d: string, t: number }} Seg */

/** @returns {Seg[]} */
function itinereSegments() {
  const g = readJson(join(RAW, 'itinere', 'itinere_roads.geojson'));
  /** @type {Seg[]} */
  const out = [];
  for (const f of g.features) {
    const p = f.properties;
    if (p.Type !== 'Main Road') continue;
    const lines =
      f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const line of lines)
      out.push({
        points: line.map(([x, y]) => fromWorldMercator(x, y)),
        n: p.Name ?? '',
        s: -300,
        e: 300,
        c: CERT[p.Segment_s] ?? 0,
        d: 'itinere',
        t: 2,
      });
  }
  return out;
}

/** @returns {Seg[]} */
function thurayyaSegments() {
  const places = readJson(join(RAW, 'thurayya', 'places.geojson'));
  const name = new Map(
    places.features.map((f) => [
      f.properties.cornuData.cornu_URI,
      cleanTranslit(f.properties.cornuData.toponym_translit),
    ]),
  );
  const routes = readJson(join(RAW, 'thurayya', 'routes.json'));
  return routes.features.map((f) => ({
    points: f.geometry.coordinates,
    n: `${name.get(f.properties.sToponym) ?? ''}–${name.get(f.properties.eToponym) ?? ''}`,
    s: 800,
    e: 1000,
    c: 1,
    d: 'althurayya',
    t: 2,
  }));
}

/** @returns {Seg[]} */
function pazoutSegments() {
  /** @type {Map<string, Seg>} */
  const byId = new Map();
  for (const [period, s, e] of PAZOUT_PERIODS) {
    const g = readJson(join(RAW, 'pazout', `${period}_roads.geojson`));
    for (const f of g.features) {
      const p = f.properties;
      const lines =
        f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates;
      lines.forEach((line, k) => {
        const points = line.map(([x, y]) => fromWorldMercator(x, y));
        const key = `${p.Id}|${k}|${points.length}|${points[0].join()}`;
        const prev = byId.get(key);
        const c = CERT[p.roadCer] ?? 0;
        if (prev && prev.e === s) {
          prev.e = e;
          prev.c = Math.min(prev.c, c);
        } else
          byId.set(prev ? `${key}|${s}` : key, {
            points,
            n: p.name ?? '',
            s,
            e,
            c,
            d: 'pazout-levant-roads',
            t: p.typeCode === 2 ? 2 : 1,
          });
      });
    }
  }
  return [...byId.values()];
}

function routeFeatures(segs, { tolerance, digits, named }) {
  const key = (s) => `${s.d}|${s.s}|${s.e}|${s.c}|${s.t}`;
  const lines = (
    named
      ? segs
      : chain(
          segs.map((s) => ({ ...s, points: quantize(s.points, digits) })),
          key,
        )
  ).flatMap((s) => {
    const pts = quantize(simplify(s.points, tolerance), digits);
    return pts.length < 2 ? [] : [{ ...s, points: pts }];
  });
  /** @param {Seg} s */
  const propsOf = (s) => {
    /** @type {Record<string, unknown>} */
    const props = { s: s.s, e: s.e, c: s.c, d: s.d };
    if (s.t === 1) props.t = 1;
    if (named && s.n) props.n = s.n;
    return props;
  };
  if (named)
    return lines.map((s) => ({
      type: 'Feature',
      properties: propsOf(s),
      geometry: { type: 'LineString', coordinates: s.points },
    }));
  // Overview zooms carry no names: one MultiLineString per property set keeps the file small.
  /** @type {Map<string, Seg[]>} */
  const groups = new Map();
  for (const s of lines) groups.set(key(s), [...(groups.get(key(s)) ?? []), s]);
  return [...groups.values()].map((g) => ({
    type: 'Feature',
    properties: propsOf(g[0]),
    geometry: { type: 'MultiLineString', coordinates: g.map((s) => s.points) },
  }));
}

/* ---------------- cities ---------------- */

/** @typedef {{ i: string, n: string, a?: string | null, as?: 'wd', qid?: string, m?: string, me?: string, s: number, e: number, c: number, d: string, t: string, lon: number, lat: number, rank: number, pop?: [number, number][] }} Place */

function cleanTranslit(s) {
  return String(s ?? '')
    .replace(/ŧ/g, '')
    .trim();
}

/** Place type codes in feature props (`t`); the UI translates them. */
const TYPE = {
  metropoles: 'm',
  capitals: 'k',
  towns: 'w',
  villages: 'v',
  waystations: 'y',
  city: 'c',
  settlement: 's',
  station: 'y',
  fort: 'f',
  urban: 'u',
};

/** @returns {Place[]} */
function thurayyaPlaces() {
  const g = readJson(join(RAW, 'thurayya', 'places.geojson'));
  const keep = { metropoles: 3, capitals: 2, towns: 1, villages: 0, waystations: 0 };
  return g.features.flatMap((f) => {
    const d = f.properties.cornuData;
    const rank = keep[d.top_type_hom];
    if (rank === undefined) return [];
    return [
      {
        i: `th-${d.cornu_URI}`,
        n: cleanTranslit(d.toponym_translit),
        a: d.toponym_arabic || null,
        s: 800,
        e: 1000,
        c: 1,
        d: 'althurayya',
        t: d.top_type_hom,
        lon: Number(d.coord_lon),
        lat: Number(d.coord_lat),
        rank,
      },
    ];
  });
}

/** @returns {Place[]} */
function pazoutPlaces() {
  const keep = { city: 2, settlement: 0, station: 0, fort: 0 };
  /** @type {Map<string, Place>} */
  const byId = new Map();
  for (const [period, s, e, flags] of PAZOUT_PERIODS) {
    const g = readJson(join(RAW, 'pazout', `${period}_sites.geojson`));
    for (const f of g.features) {
      const p = f.properties;
      const rank = keep[p.type];
      if (rank === undefined) continue;
      const vals = flags.map((k) => p[k]);
      const c = vals.includes('yes') ? 2 : vals.includes('possible') ? 0 : 1;
      const [lon, lat] = fromWorldMercator(...f.geometry.coordinates);
      const id = `pz-${p.Id}`;
      const prev = byId.get(id);
      if (prev && prev.e === s) {
        prev.e = e;
        prev.c = Math.min(prev.c, c);
      } else if (!prev)
        byId.set(id, {
          i: id,
          n: p.name || p.modernName,
          s,
          e,
          c,
          d: 'pazout-levant-roads',
          t: p.type,
          lon,
          lat,
          rank,
        });
    }
  }
  return [...byId.values()];
}

/** @returns {Place[]} */
function pleiadesPlaces() {
  const dir = join(RAW, 'pleiades', 'data', 'gis');
  const csv = (name) => {
    const rows = parseCsv(readFileSync(join(dir, name), 'utf8'));
    const head = rows[0];
    return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
  };
  const TYPES = new Set(['settlement', 'urban', 'polis', 'fortified-settlement']);
  /** @type {Map<string, Set<string>>} */
  const types = new Map();
  for (const r of csv('places_place_types.csv')) {
    if (!TYPES.has(r.place_type)) continue;
    if (!types.has(r.place_id)) types.set(r.place_id, new Set());
    types.get(r.place_id)?.add(r.place_type);
  }
  /** @type {Map<string, { s: number, e: number, c: number }>} */
  const when = new Map();
  for (const r of csv('location_points.csv')) {
    if (!types.has(r.place_id) || r.year_after_which === '' || r.year_before_which === '') continue;
    const s = Number(r.year_after_which);
    const e = Number(r.year_before_which);
    if (!Number.isFinite(s) || !Number.isFinite(e)) continue;
    const c =
      r.association_certainty === 'certain' ? (r.location_precision === 'precise' ? 2 : 1) : 0;
    const prev = when.get(r.place_id);
    when.set(
      r.place_id,
      prev
        ? { s: Math.min(prev.s, s), e: Math.max(prev.e, e), c: Math.max(prev.c, c) }
        : { s, e, c },
    );
  }
  /** @type {Map<string, string>} */
  const arabic = new Map();
  for (const r of csv('names.csv'))
    if (r.language_tag === 'ar' && r.attested_form && !arabic.has(r.place_id))
      arabic.set(r.place_id, r.attested_form.trim());
  // Arabic from Wikidata where Pleiades has none (items linked by P1584; unreviewed).
  const wdPath = join(RAW, 'wd', 'pleiades-ar.json');
  /** @type {Record<string, { qid: string, ar: string, en?: string, p31: string[] }>} */
  const wd = existsSync(wdPath) ? readJson(wdPath).labels : {};
  /** @type {Map<string, number>} */
  const links = new Map();
  for (const r of csv('connections.csv')) {
    const to = String(r.connects_to).split('/').pop() ?? '';
    links.set(to, (links.get(to) ?? 0) + 1);
  }
  const out = [];
  for (const r of csv('places.csv')) {
    const t = types.get(r.id);
    const w = when.get(r.id);
    const lat = Number(r.representative_latitude);
    const lon = Number(r.representative_longitude);
    if (
      !t ||
      !w ||
      r.representative_latitude === '' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lon)
    )
      continue;
    const s = Math.max(-5000, noYearZero(w.s));
    const e = Math.min(2026, noYearZero(w.e));
    if (e < s || s > 2026) continue;
    const wdi = wd[r.id];
    const kind = wdi ? wikidataKind(wdi.p31) : null;
    const useWd = !arabic.has(r.id) && kind === 'ancient';
    out.push({
      i: `pl-${r.id}`,
      n: r.title,
      a: arabic.get(r.id) ?? (useWd ? wdi.ar : null),
      ...(useWd ? { as: /** @type {const} */ ('wd'), qid: wdi.qid } : {}),
      ...(kind === 'modern' ? { m: wdi.ar, ...(wdi.en ? { me: wdi.en } : {}), qid: wdi.qid } : {}),
      s,
      e,
      c: w.c,
      d: 'pleiades',
      t: t.has('urban') || t.has('polis') ? 'urban' : 'settlement',
      lon,
      lat,
      rank: (t.has('urban') || t.has('polis') ? 100 : 0) + (links.get(r.id) ?? 0),
    });
  }
  return out;
}

/**
 * Wikidata classes (P31) of the item linked to a Pleiades place. 'ancient': the item is the
 * ancient place itself (ancient city, archaeological site, former settlement, ruins, tell,
 * polis, Roman city, Ancient Greek archaeological site) and not also a living settlement.
 * 'modern': a living settlement (comune, city, town, village, municipality…). null: neither
 * (a river, an island…): its label is not used at all.
 */
const WD_ANCIENT = new Set([
  'Q15661340', // ancient city
  'Q839954', // archaeological site
  'Q22674925', // former settlement
  'Q109607', // ruins
  'Q755017', // tell
  'Q148837', // polis
  'Q2202509', // Roman city
  'Q93342462', // Ancient Greek archaeological site
]);
const WD_MODERN = new Set([
  'Q515', // city
  'Q1549591', // big city
  'Q1637706', // city with millions of inhabitants
  'Q200250', // metropolis
  'Q5119', // capital
  'Q2264924', // port city
  'Q3957', // town
  'Q532', // village
  'Q15284', // municipality
  'Q747074', // comune of Italy
  'Q484170', // commune of France
  'Q2074737', // municipality of Spain
  'Q42744322', // urban municipality in Germany
  'Q116457956', // municipality without town privileges in Germany
  'Q16127605', // populated place in Syria
  'Q125366925', // village in Egypt
  'Q56557504', // city of Iran
]);
/** @param {string[]} p31 @returns {'ancient' | 'modern' | null} */
function wikidataKind(p31) {
  if (p31.some((c) => WD_MODERN.has(c))) return 'modern';
  if (p31.some((c) => WD_ANCIENT.has(c))) return 'ancient';
  return null;
}

/** @returns {Place[] | null} */
function sedacPlaces() {
  const dir = join(RAW, 'sedac');
  if (!existsSync(dir)) return null;
  const files = readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.csv'));
  if (files.length === 0) return null;
  if (Object.keys(SEDAC_CERTAINTY).length === 0)
    throw new Error(
      'data/raw/sedac/ has CSV files, but SEDAC_CERTAINTY in scripts/data/import-overlays.mjs is empty: map each "Certainty" code from the dataset documentation first.',
    );
  const out = [];
  for (const file of files) {
    const rows = parseUrbanCsv(readFileSync(join(dir, file), 'utf8'));
    if (!rows) throw new Error(`${file}: expected City, Latitude, Longitude and year columns`);
    for (const r of rows) {
      if (r.pop.length === 0) continue;
      const c = SEDAC_CERTAINTY[r.certainty];
      if (c === undefined)
        throw new Error(`${file}: unknown Certainty code "${r.certainty}" (${r.city})`);
      out.push({
        i: `rs-${file.replace(/\.csv$/i, '')}-${r.city}-${r.lat}-${r.lon}`,
        n: r.city,
        a: null,
        s: r.pop[0][0],
        e: r.pop.at(-1)?.[0] ?? r.pop[0][0],
        c,
        d: 'reba-urban-population',
        t: 'city',
        lon: r.lon,
        lat: r.lat,
        rank: 1000,
        pop: r.pop,
      });
    }
  }
  return out;
}

function placeFeatures(places) {
  return places
    .sort((a, b) => b.rank - a.rank)
    .map((p) => {
      /** @type {Record<string, unknown>} */
      const props = { n: p.n, s: p.s, e: p.e, c: p.c, d: p.d, t: TYPE[p.t] ?? p.t };
      if (p.a) props.a = p.a;
      // Arabic from another source than the dataset (Wikidata), flagged as unreviewed.
      if (p.a && p.as) props.as = p.as;
      // The living place's names today (Wikidata), for the tooltip only.
      if (p.m) props.m = p.m;
      if (p.me) props.me = p.me;
      for (const [y, v] of p.pop ?? []) props[`p${y}`] = v;
      return {
        type: 'Feature',
        properties: props,
        geometry: { type: 'Point', coordinates: quantize([[p.lon, p.lat]], 4)[0] },
      };
    });
}

/* ---------------- packs ---------------- */

/** Short dataset keys in feature props (`d`); the manifest maps them to source ids. */
const DATASET = {
  itinere: 'it',
  althurayya: 'th',
  'pazout-levant-roads': 'pz',
  pleiades: 'pl',
  'reba-urban-population': 'rs',
};
const TILE = 10;

/** Sources are read from the features (`d`), with the years each covers in the file. */
function writePack(packs, { id, kind, minzoom, maxzoom, features, tiled = false }) {
  for (const f of features) f.properties.d = DATASET[f.properties.d] ?? f.properties.d;
  /** @type {Map<string, any[]>} */
  const groups = new Map();
  for (const f of features) {
    let key = '';
    if (tiled) {
      const c =
        f.geometry.type === 'Point'
          ? f.geometry.coordinates
          : f.geometry.coordinates[f.geometry.coordinates.length >> 1];
      key = `${Math.floor(c[0] / TILE)}_${Math.floor(c[1] / TILE)}`;
    }
    const g = groups.get(key);
    if (g) g.push(f);
    else groups.set(key, [f]);
  }
  let total = 0;
  let max = 0;
  for (const [key, feats] of [...groups].sort()) {
    const file = key ? `${id}-${key}.json` : `${id}.json`;
    const body = JSON.stringify({ type: 'FeatureCollection', features: feats });
    writeFileSync(join(OUT, file), body);
    const bytes = Buffer.byteLength(body);
    total += bytes;
    max = Math.max(max, bytes);
    const [tx, ty] = key ? key.split('_').map(Number) : [0, 0];
    /** Years each dataset in this file covers (the credit line names only what is shown). */
    /** @type {Record<string, [number, number]>} */
    const spans = {};
    for (const f of feats) {
      const src = Object.keys(DATASET).find((k) => DATASET[k] === f.properties.d) ?? f.properties.d;
      const cur = spans[src];
      spans[src] = cur
        ? [Math.min(cur[0], f.properties.s), Math.max(cur[1], f.properties.e)]
        : [f.properties.s, f.properties.e];
    }
    packs.push({
      id: key ? `${id}-${key}` : id,
      kind,
      url: `/data/overlays/${file}`,
      s: Math.min(...feats.map((f) => f.properties.s)),
      e: Math.max(...feats.map((f) => f.properties.e)),
      minzoom,
      maxzoom,
      bbox: key ? [tx * TILE, ty * TILE, (tx + 1) * TILE, (ty + 1) * TILE] : null,
      bytes,
      sources: Object.keys(spans),
      spans,
    });
  }
  console.log(
    `${id}: ${features.length} features, ${groups.size} file(s), ${(total / 1024).toFixed(0)} KB (largest ${(max / 1024).toFixed(0)} KB)`,
  );
}

/**
 * docs/arabic-places-priority.md: the 200 places whose Arabic names matter most, for the
 * owner's review. Order: capitals in data/polities.json (shown on the map with their names),
 * then places by population (SEDAC, when imported), then places named in events, then the
 * datasets' own prominence (Pleiades: urban/polis + connections; al-Thurayya: metropoles).
 * @param {Place[]} places
 * @param {{ missing: number, fromWd: number }} stats
 */
function writePriorityDoc(places, stats) {
  const LIMIT = 200;
  /** @type {{ key: string, en: string, ar: string | null, source: string, why: string, today?: string, search: SearchPlace }[]} */
  const rows = [];
  const seen = new Set();
  const push = (/** @type {typeof rows[number]} */ r) => {
    const k = r.en.toLowerCase();
    if (seen.has(k) || rows.length >= LIMIT) return;
    seen.add(k);
    rows.push(r);
  };
  const polities = readJson(join(ROOT, 'data', 'polities.json'));
  /** @type {Map<string, { en: string, ar: string | null, qid: string | null, n: number, lon: number, lat: number, s: number, e: number }>} */
  const caps = new Map();
  for (const p of polities)
    for (const c of p.capitals ?? []) {
      const k = c.name.en;
      const prev = caps.get(k);
      caps.set(k, {
        en: k,
        ar: c.name.ar,
        qid: c.wikidata_qid ?? null,
        n: (prev?.n ?? 0) + 1,
        lon: prev?.lon ?? c.lon,
        lat: prev?.lat ?? c.lat,
        s: Math.min(prev?.s ?? Infinity, c.valid.start),
        e: Math.max(prev?.e ?? -Infinity, c.valid.end),
      });
    }
  // Capitals take at most 120 rows (most-used first), so map places get a share of the list.
  const CAPITALS = 120;
  for (const c of [...caps.values()]
    .sort((a, b) => b.n - a.n || a.en.localeCompare(b.en))
    .slice(0, CAPITALS))
    push({
      key: c.qid ? `wikidata ${c.qid}` : '',
      en: c.en,
      ar: c.ar,
      source: c.ar ? 'wikidata (capital)' : '',
      why: `capital (${c.n} ${c.n === 1 ? 'polity' : 'polities'})`,
      search: {
        key: c.qid ? `wikidata:${c.qid}` : `capital:${c.en}`,
        kind: 'capital',
        en: c.en,
        ar: c.ar,
        ar_from: c.ar ? 'wikidata' : null,
        today_en: null,
        today_ar: null,
        lon: c.lon,
        lat: c.lat,
        start: c.s,
        end: c.e,
        dataset: 'cliopatria',
      },
    });
  const label = (/** @type {Place} */ p) =>
    p.a ? (p.as === 'wd' ? 'wikidata' : p.d === 'pleiades' ? 'pleiades' : p.d) : '';
  const latestPop = (/** @type {Place} */ p) => (p.pop?.length ? p.pop[p.pop.length - 1][1] : 0);
  /** @returns {SearchPlace} */
  const searchOf = (/** @type {Place} */ p) => ({
    key: p.i,
    kind: 'place',
    en: p.n,
    ar: p.a ?? null,
    ar_from: p.a ? (p.as === 'wd' ? 'wikidata' : p.d) : null,
    today_en: p.me ?? null,
    today_ar: p.m ?? null,
    lon: p.lon,
    lat: p.lat,
    start: p.s,
    end: p.e,
    dataset: p.d,
  });
  for (const p of places
    .filter((p) => latestPop(p) > 0)
    .sort((a, b) => latestPop(b) - latestPop(a)))
    push({
      key: p.i,
      en: p.n,
      ar: p.a ?? null,
      source: label(p),
      why: 'population (SEDAC)',
      search: searchOf(p),
    });
  // Event places: every event's `place` is still null (docs/data-gaps.md), so none yet.
  const prominent = places
    .filter((p) => p.d === 'pleiades' || p.d === 'althurayya')
    .sort((a, b) => b.rank - a.rank);
  for (const p of prominent)
    push({
      key: p.i,
      en: p.n,
      ar: p.a ?? null,
      today: p.m ? `${p.m}${p.me ? ` (${p.me})` : ''}` : '',
      source: label(p),
      why:
        p.d === 'pleiades' ? 'Pleiades: urban/polis, most connections' : 'al-Thurayya: metropole',
      search: searchOf(p),
    });
  const cell = (/** @type {string} */ v) => v.replace(/\|/g, '\\|');
  const lines = [
    '# Arabic place names: review priority',
    '',
    `Generated by \`npm run data:import:overlays\` on ${TODAY}. Do not edit by hand: corrections go in the`,
    'source data (polity capitals: `data/polities.json`; map places: an override file to be added),',
    'then re-run the importer.',
    '',
    `The 200 places to review first. Every Arabic name here is **unreviewed** (\`ar_reviewed: false\`).`,
    'Order: capitals of polities in the data (the 120 used by most polities), then the largest cities',
    'by population (none until the',
    'SEDAC file is imported), then places named in events (none yet: event places are not set), then',
    "the datasets' own prominence (Pleiades: urban places and polis, by number of connections;",
    'al-Thurayya: metropoles and capitals).',
    '',
    `Map-wide: ${stats.fromWd} Pleiades places take their Arabic from Wikidata (items linked by P1584),`,
    `${stats.missing} places have no Arabic and show in English with an "EN" marker in the Arabic UI.`,
    '',
    "Wikidata's Arabic is the place's name only when the linked item is the ancient place itself",
    '(P31: ancient city, archaeological site, former settlement, ruins, tell, polis, Roman city).',
    'When the item is the living city that grew there (comune, city, town, village…), the ancient',
    'name stays (English, with an "EN" marker in the Arabic UI) and the modern Arabic goes in the',
    'tooltip as "today: …" (column "Today"). Parthenope/Neapolis is not shown as Naples.',
    '',
    '| # | Place (English) | Arabic name (current) | Arabic from | Today (Wikidata, tooltip only) | Why listed | Key |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...rows.map(
      (r, i) =>
        `| ${i + 1} | ${cell(r.en)} | ${r.ar ? cell(r.ar) : '**MISSING**'} | ${r.source || '—'} | ${r.today ? cell(r.today) : '—'} | ${r.why} | ${r.key} |`,
    ),
    '',
  ];
  writeFileSync(join(ROOT, 'docs', 'arabic-places-priority.md'), lines.join('\n'));
  // The same 200 places for the site search (lib/search): names in both scripts, the modern
  // name where Wikidata links the living city, coordinates and years.
  writeFileSync(
    join(ROOT, 'lib', 'search', 'places.generated.json'),
    JSON.stringify(rows.map((r) => r.search), null, 1) + '\n',
  );
}

/**
 * @typedef {{ key: string, kind: 'capital' | 'place', en: string, ar: string | null,
 *   ar_from: string | null, today_en: string | null, today_ar: string | null, lon: number,
 *   lat: number, start: number, end: number, dataset: string }} SearchPlace
 */

async function main() {
  await ensureDownloads();
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  const packs = [];

  const itinere = itinereSegments();
  const islamic = [...thurayyaSegments(), ...pazoutSegments()];
  const Z0 = { tolerance: 0.06, digits: 2, named: false };
  const Z4 = { tolerance: 0.015, digits: 3, named: true };
  const Z6 = { tolerance: 0.003, digits: 3, named: true };
  writePack(packs, {
    id: 'routes-roman-z0',
    kind: 'routes',
    minzoom: 0,
    maxzoom: 4,
    features: routeFeatures(itinere, Z0),
  });
  writePack(packs, {
    id: 'routes-roman-z4',
    kind: 'routes',
    minzoom: 4,
    maxzoom: 6,
    features: routeFeatures(itinere, Z4),
    tiled: true,
  });
  writePack(packs, {
    id: 'routes-roman-z6',
    kind: 'routes',
    minzoom: 6,
    maxzoom: 24,
    features: routeFeatures(itinere, Z6),
    tiled: true,
  });
  // al-Thurayya has files of its own, so the app can leave it out (ENABLE_ALTHURAYYA).
  writePack(packs, {
    id: 'routes-th-z0',
    kind: 'routes',
    minzoom: 0,
    maxzoom: 4,
    features: routeFeatures(
      islamic.filter((s) => s.t === 2 && s.d === 'althurayya'),
      Z0,
    ),
  });
  writePack(packs, {
    id: 'routes-pz-z0',
    kind: 'routes',
    minzoom: 0,
    maxzoom: 4,
    features: routeFeatures(
      islamic.filter((s) => s.t === 2 && s.d !== 'althurayya'),
      Z0,
    ),
  });
  // Detail files per dataset and period, so one moment loads only its own period's roads.
  /** @type {Map<string, Seg[]>} */
  const eras = new Map();
  for (const sg of islamic) {
    const k = `${DATASET[sg.d]}${sg.s}-${sg.e}`;
    eras.set(k, [...(eras.get(k) ?? []), sg]);
  }
  for (const [k, segs] of eras) {
    writePack(packs, {
      id: `routes-${k}-z4`,
      kind: 'routes',
      minzoom: 4,
      maxzoom: 6,
      features: routeFeatures(segs, Z4),
      tiled: true,
    });
    writePack(packs, {
      id: `routes-${k}-z6`,
      kind: 'routes',
      minzoom: 6,
      maxzoom: 24,
      features: routeFeatures(segs, Z6),
      tiled: true,
    });
  }

  const pleiades = pleiadesPlaces();
  const thurayya = thurayyaPlaces();
  const pazout = pazoutPlaces();
  const sedac = sedacPlaces();
  const MAJOR_PLEIADES = 300;
  const plSorted = pleiades.sort((a, b) => b.rank - a.rank);
  const major = [
    ...plSorted.slice(0, MAJOR_PLEIADES),
    ...pazout.filter((p) => p.rank >= 2),
    ...(sedac ?? []),
  ];
  writePack(packs, {
    id: 'cities-major',
    kind: 'cities',
    minzoom: 0,
    maxzoom: 24,
    features: placeFeatures(major),
  });
  writePack(packs, {
    id: 'cities-major-th',
    kind: 'cities',
    minzoom: 0,
    maxzoom: 24,
    features: placeFeatures(thurayya.filter((p) => p.rank >= 2)),
  });
  writePack(packs, {
    id: 'cities-ancient',
    kind: 'cities',
    minzoom: 4,
    maxzoom: 24,
    features: placeFeatures(plSorted.slice(MAJOR_PLEIADES)),
    tiled: true,
  });
  writePack(packs, {
    id: 'cities-th',
    kind: 'cities',
    minzoom: 4,
    maxzoom: 24,
    features: placeFeatures(thurayya.filter((p) => p.rank < 2)),
    tiled: true,
  });
  writePack(packs, {
    id: 'cities-levant',
    kind: 'cities',
    minzoom: 4,
    maxzoom: 24,
    features: placeFeatures(pazout.filter((p) => p.rank < 2)),
    tiled: true,
  });

  const inputs = Object.fromEntries(
    [
      ['itinere/itinere_roads.geojson'],
      ['thurayya/routes.json'],
      ['thurayya/places.geojson'],
      ['pleiades/data/gis/places.csv'],
      ['pleiades/data/gis/location_points.csv'],
      ['wd/pleiades-ar.json'],
      ...PAZOUT_PERIODS.flatMap(([p]) => [
        [`pazout/${p}_roads.geojson`],
        [`pazout/${p}_sites.geojson`],
      ]),
    ].map(([rel]) => [rel, sha256(join(RAW, rel))]),
  );
  writeFileSync(
    join(OUT, 'manifest.json'),
    JSON.stringify({ generated: TODAY, tile: TILE, datasets: DATASET, packs, inputs }, null, 1) +
      '\n',
  );

  const sourcesPath = join(ROOT, 'data', 'sources.json');
  const all = [...SOURCES, ...(sedac ? [SEDAC_SOURCE] : [])];
  const sources = readJson(sourcesPath).filter((s) => !all.some((n) => n.id === s.id));
  writeFileSync(sourcesPath, JSON.stringify([...sources, ...all], null, 2) + '\n');
  const arMissing = [...pleiades, ...pazout, ...(sedac ?? [])].filter((p) => !p.a).length;
  const fromWd = pleiades.filter((p) => p.as === 'wd').length;
  console.log(
    `places without an Arabic name (shown in English): ${arMissing}; Arabic from Wikidata: ${fromWd}`,
  );
  writePriorityDoc([...pleiades, ...thurayya, ...pazout, ...(sedac ?? [])], {
    missing: arMissing,
    fromWd,
  });
}

await main();
