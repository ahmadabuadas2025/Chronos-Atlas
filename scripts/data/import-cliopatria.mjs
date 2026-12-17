// @ts-check
/**
 * Import polities, border snapshots, area stats and Egypt's country periods from
 * Cliopatria (Seshat Global History Databank, CC BY 4.0), and simplify the polygons at
 * three zoom levels with mapshaper.
 *
 *   npm run data:fetch    (downloads data/raw/cliopatria/cliopatria.geojson)
 *   npm run data:import:cliopatria
 *
 * Selection (see SELECTION below): the world in 117 CE, the 610–661 CE window, and every
 * polity row whose territory contains Cairo (the Egypt deep dive).
 *
 * Transformations, recorded here and in docs/data-gaps.md:
 * - Cliopatria rows that end in "year 0" end in 1 BCE (-1) here: our calendar has no year 0.
 * - Names in parentheses are Cliopatria "relation" rows (overlords); they are skipped.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import mapshaper from 'mapshaper';
import { facts } from './wikidata.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const RAW = join(ROOT, 'data', 'raw', 'cliopatria', 'cliopatria.geojson');
const GEO_OUT = join(ROOT, 'public', 'data', 'geo');
const TODAY = new Date().toISOString().slice(0, 10);
const AGENT = {
  created_by: 'agent',
  agent_model: 'claude-opus-5-5',
  verified_by: null,
  review_status: 'draft',
  updated_at: TODAY,
};
const SOURCE = 'cliopatria';

const SELECTION = {
  world117: [
    'Roman Empire',
    'Parthian Empire',
    'Kushan Empire',
    'Han Dynasty',
    'Kingdom of Axum',
    'Mayan City-States',
  ],
  islamicEra: {
    from: 610,
    to: 661,
    names: [
      'Rashidun Caliphate',
      'Umayyad Caliphate',
      'Eastern Roman Empire',
      'Byzantine Empire',
      'Sasanian Empire',
      'Sui Dynasty',
      'Tang Dynasty',
      "Harsha's Empire",
      'Lakhmid Kingdom',
      'Ghassanids',
      'Kingdom of Axum',
    ],
  },
  egypt: { iso: 'egy', point: /** @type {[number, number]} */ ([31.24, 30.04]) },
};

/** Map-ready colours for the polities we show most (others stay null = default palette). */
const COLORS = {
  'roman-empire': 'porphyry',
  'parthian-empire': 'terracotta',
  'kushan-empire': 'gold',
  'han-dynasty': 'jade',
  'kingdom-of-axum': 'bronze',
  'mayan-city-states': 'lapis',
  'rashidun-caliphate': 'islamicGreen',
  'umayyad-caliphate': 'islamicGreen',
  'eastern-roman-empire': 'porphyry',
  'byzantine-empire': 'porphyry',
  'sasanian-empire': 'terracotta',
  'tang-dynasty': 'jade',
  'sui-dynasty': 'jade',
  'harshas-empire': 'gold',
};

/**
 * Arabic names where the Wikidata item Cliopatria links is not the polity itself
 * (e.g. "British Africa" links the Scramble for Africa). Written by Claude; unreviewed.
 */
const AR_OVERRIDES = {
  'british-africa': 'أفريقيا البريطانية',
  'harshas-empire': 'إمبراطورية هارشا',
  'lower-egypt': 'مصر السفلى',
  'muhammad-ali-dynasty': 'الأسرة العلوية',
  'assyrian-egypt': 'مصر تحت الحكم الآشوري',
  'arab-republic-of-egypt': 'جمهورية مصر العربية',
  'mayan-city-states': 'دويلات المايا',
  'eastern-roman-empire': 'الإمبراطورية الرومانية الشرقية',
};

const slugify = (/** @type {string} */ s) =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
const yr = (/** @type {number} */ y) => (y < 0 ? `${-y}bce` : `${y}`);
const fixYear = (/** @type {number} */ y) => (y === 0 ? -1 : y);

/** @param {string} name */
function kindFor(name) {
  if (/caliphate/i.test(name)) return 'caliphate';
  if (/sultanate/i.test(name)) return 'sultanate';
  if (/city-states/i.test(name)) return 'city-states';
  if (/confedera/i.test(name)) return 'confederation';
  if (/republic/i.test(name)) return 'republic';
  if (/empire/i.test(name)) return 'empire';
  if (/kingdom|khedivate/i.test(name)) return 'kingdom';
  if (/dynasty|tulunids|ghassanids|hyksos/i.test(name)) return 'dynasty';
  if (/egypt$|directory|consulate|africa/i.test(name)) return 'other';
  return 'other';
}

/** Point in polygon (ray casting) for Polygon/MultiPolygon geometries. */
function contains(/** @type {any} */ g, /** @type {[number, number]} */ [x, y]) {
  const inRing = (/** @type {number[][]} */ r) => {
    let c = false;
    for (let i = 0, k = r.length - 1; i < r.length; k = i++) {
      const [xi, yi] = /** @type {[number, number]} */ (r[i]);
      const [xk, yk] = /** @type {[number, number]} */ (r[k]);
      if (yi > y !== yk > y && x < ((xk - xi) * (y - yi)) / (yk - yi) + xi) c = !c;
    }
    return c;
  };
  const polys =
    g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : [];
  return polys.some(
    (/** @type {number[][][]} */ p) => inRing(p[0] ?? []) && !p.slice(1).some(inRing),
  );
}

async function main() {
  /** @type {{ features: any[] }} */
  const raw = JSON.parse(readFileSync(RAW, 'utf8'));
  const polityRows = raw.features.filter(
    (f) => f.properties.Type === 'POLITY' && f.geometry && !f.properties.Name.startsWith('('),
  );

  /** @type {Map<string, any>} snapshot id -> feature */
  const selected = new Map();
  const egyptIds = new Set();
  const add = (/** @type {any} */ f) => {
    const p = f.properties;
    const id = `${slugify(p.Name)}-${yr(fixYear(p.FromYear))}-${yr(fixYear(p.ToYear))}`;
    selected.set(id, f);
    return id;
  };
  for (const f of polityRows) {
    const p = f.properties;
    if (SELECTION.world117.includes(p.Name) && p.FromYear <= 117 && 117 <= p.ToYear) add(f);
    const w = SELECTION.islamicEra;
    if (w.names.includes(p.Name) && p.FromYear <= w.to && p.ToYear >= w.from) add(f);
    if (contains(f.geometry, SELECTION.egypt.point)) egyptIds.add(add(f));
  }
  console.log(`selected ${selected.size} snapshots (${egyptIds.size} for Egypt)`);

  // ----- Polities (overall span from all of the polity's Cliopatria rows) -----
  const names = [...new Set([...selected.values()].map((f) => f.properties.Name))];
  const qids = [
    ...new Set([...selected.values()].map((f) => f.properties.Wikidata).filter(Boolean)),
  ];
  const wd = new Map((await facts(qids)).map((x) => [x.qid, x]));
  const missingArabic = [];
  const polities = names.map((name) => {
    const rows = polityRows.filter((f) => f.properties.Name === name).map((f) => f.properties);
    const first = /** @type {any} */ (rows[0]);
    const qid = first.Wikidata || null;
    const seshat = rows.find((r) => r.SeshatID)?.SeshatID || null;
    const id = slugify(name);
    const ar =
      /** @type {Record<string,string>} */ (AR_OVERRIDES)[id] ?? (qid ? wd.get(qid)?.ar : null);
    if (!ar) missingArabic.push(name);
    return {
      id,
      name: { en: name, ar: ar ?? name, ar_reviewed: false },
      kind: kindFor(name),
      valid: {
        start: fixYear(Math.min(...rows.map((r) => r.FromYear))),
        end: fixYear(Math.max(...rows.map((r) => r.ToYear))),
      },
      color: /** @type {Record<string,string>} */ (COLORS)[id] ?? null,
      wikidata_qid: qid,
      seshat_id: seshat,
      ...AGENT,
      certainty: 'medium',
      source_ids: qid ? [SOURCE, 'wikidata'] : [SOURCE],
    };
  });

  // ----- Border snapshots + area stats -----
  const snapshots = [];
  const stats = [];
  for (const [id, f] of [...selected].sort(([a], [b]) => a.localeCompare(b))) {
    const p = f.properties;
    const valid = { start: fixYear(p.FromYear), end: fixYear(p.ToYear) };
    const certainty = valid.end < -1000 ? 'low' : 'medium';
    snapshots.push({
      id,
      polity_id: slugify(p.Name),
      valid,
      feature_id: id,
      ...AGENT,
      certainty,
      source_ids: [SOURCE],
    });
    stats.push({
      id: `area-${id}`,
      metric: 'area',
      scope: { kind: 'polity', id: slugify(p.Name) },
      at: { kind: 'span', start: { year: valid.start }, end: { year: valid.end } },
      value: Math.round(p.Area),
      range: null,
      unit: 'km2',
      method: 'computed',
      ...AGENT,
      certainty,
      source_ids: [SOURCE],
    });
  }

  // ----- Egypt country periods: consecutive rows of the same polity merge -----
  const egyptRows = [...egyptIds]
    .map((id) => ({ id, p: selected.get(id).properties }))
    .sort((a, b) => a.p.FromYear - b.p.FromYear || a.p.ToYear - b.p.ToYear);
  /** @type {any[]} */
  const periods = [];
  for (const { p } of egyptRows) {
    const polityId = slugify(p.Name);
    const start = fixYear(p.FromYear);
    const end = fixYear(p.ToYear);
    const last = periods.findLast((x) => x.polity_id === polityId);
    if (last && start <= last.valid.end + 1 + (last.valid.end === -1 ? 1 : 0)) {
      last.valid.end = Math.max(last.valid.end, end);
      continue;
    }
    const polity = polities.find((x) => x.id === polityId);
    periods.push({
      id: `egy-${polityId}-${yr(start)}`,
      iso: 'egy',
      polity_id: polityId,
      name: { ...(polity?.name ?? { en: p.Name, ar: p.Name, ar_reviewed: false }) },
      valid: { start, end },
      summary: null,
      ...AGENT,
      certainty: end < -1000 ? 'low' : 'medium',
      source_ids: [SOURCE],
    });
  }

  // ----- Geometry: three levels of detail -----
  mkdirSync(GEO_OUT, { recursive: true });
  const fc = {
    type: 'FeatureCollection',
    features: [...selected].map(([id, f]) => ({
      type: 'Feature',
      properties: { id },
      geometry: f.geometry,
    })),
  };
  const input = { 'in.json': JSON.stringify(fc) };
  // Cliopatria polygons are already generalized (~1,500 vertices for the Roman Empire), so:
  // lod0 world view (8% of removable vertices), lod1 region view
  // (30%), lod2 full source detail. keep-shapes never drops a polygon or island.
  const lods = [
    ['borders-lod0.geojson', '-simplify 8% keep-shapes', '0.01'],
    ['borders-lod1.geojson', '-simplify 30% keep-shapes', '0.001'],
    ['borders-lod2.geojson', '', '0.0001'],
  ];
  for (const [file, simplify, precision] of lods) {
    const out = await mapshaper.applyCommands(
      `-i in.json ${simplify} -o ${file} format=geojson precision=${precision}`,
      input,
    );
    writeFileSync(join(GEO_OUT, file), out[file]);
    console.log(`${file}: ${(Buffer.byteLength(out[file]) / 1024).toFixed(0)} KB`);
  }

  const write = (/** @type {string} */ table, /** @type {unknown[]} */ rows) =>
    writeFileSync(join(ROOT, 'data', `${table}.json`), JSON.stringify(rows, null, 2) + '\n');
  write(
    'polities',
    polities.sort((a, b) => a.id.localeCompare(b.id)),
  );
  write('border_snapshots', snapshots);
  write('stats', stats);
  write('country_periods', periods);
  console.log(
    `polities ${polities.length}, snapshots ${snapshots.length}, stats ${stats.length}, egypt periods ${periods.length}`,
  );
  if (missingArabic.length)
    console.log(
      'No Wikidata Arabic label (name kept in English, flagged):',
      missingArabic.join(', '),
    );
}

await main();
