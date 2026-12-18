// @ts-check
/**
 * Import the world's polities from Cliopatria (CC BY 4.0) into the data tables: polities
 * (with Wikidata names and capitals), border snapshots, areas and Egypt's country periods.
 * The map's border files are built separately (npm run geo:build) from the same rows.
 *
 *   npm run data:import:cliopatria
 *
 * - Polity names: Wikidata Arabic labels; null (flagged for translation) where none exists.
 * - Capitals: Wikidata P36 with its start/end qualifiers; a capital without dates is used only
 *   when it is the polity's only capital. Wikidata answers are cached in data/raw/wd/.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { certaintyFor, ensureRaw, loadRows, nextYear, ROOT, yr } from './cliopatria.mjs';
import { capitals as fetchCapitals, labels as fetchLabels } from './wikidata.mjs';

const CACHE = join(ROOT, 'data', 'raw', 'wd');
const TODAY = new Date().toISOString().slice(0, 10);
const AGENT = { created_by: 'agent', agent_model: 'claude-opus-5-5', verified_by: null, review_status: 'draft', updated_at: TODAY };
const SOURCE = 'cliopatria';
const MIN_YEAR = -5000;
const MAX_YEAR = 2026;
const EGYPT = { iso: 'egy', point: /** @type {[number, number]} */ ([31.24, 30.04]) };

/** Colours chosen for the polities of the first screens; the rest get a palette colour by hash. */
const COLORS = {
  'roman-empire': 'porphyry',
  'parthian-empire': 'terracotta',
  'kushan-empire': 'gold',
  'han-dynasty': 'jade',
  'kingdom-of-axum': 'lapis',
  'mayan-city-states': 'lapis',
  'rashidun-caliphate': 'islamicGreen',
  'umayyad-caliphate': 'islamicGreen',
  'abbasid-caliphate': 'islamicGreen',
  'eastern-roman-empire': 'porphyry',
  'byzantine-empire': 'porphyry',
  'sasanian-empire': 'terracotta',
  'tang-dynasty': 'jade',
  'sui-dynasty': 'jade',
  'harshas-empire': 'gold',
};
const PALETTE = ['terracotta', 'lapis', 'jade', 'porphyry', 'gold', 'islamicGreen'];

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

const clampYear = (/** @type {number} */ y) => Math.min(MAX_YEAR, Math.max(MIN_YEAR, y));
const noYear0 = (/** @type {number} */ y, /** @type {'start'|'end'} */ side) => (y === 0 ? (side === 'start' ? 1 : -1) : y);
const hash = (/** @type {string} */ s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** @param {string} name */
function kindFor(name) {
  if (/caliphate/i.test(name)) return 'caliphate';
  if (/sultanate/i.test(name)) return 'sultanate';
  if (/city-states/i.test(name)) return 'city-states';
  if (/confedera/i.test(name)) return 'confederation';
  if (/republic/i.test(name)) return 'republic';
  if (/empire/i.test(name)) return 'empire';
  if (/kingdom|khedivate|khanate|emirate/i.test(name)) return 'kingdom';
  if (/dynasty|tulunids|ghassanids|hyksos/i.test(name)) return 'dynasty';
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
  const polys = g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : [];
  return polys.some((/** @type {number[][][]} */ p) => inRing(p[0] ?? []) && !p.slice(1).some(inRing));
}

/** Cached JSON lookups so re-runs do not hit Wikidata again. */
async function cached(/** @type {string} */ file, /** @type {() => Promise<any>} */ fetcher) {
  const path = join(CACHE, file);
  if (existsSync(path)) return JSON.parse(readFileSync(path, 'utf8'));
  const v = await fetcher();
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(path, JSON.stringify(v));
  return v;
}

async function main() {
  await ensureRaw();
  const rows = loadRows();
  console.log(`${rows.length} polity rows`);

  /** @type {Map<string, typeof rows>} */
  const byPolity = new Map();
  for (const r of rows) (byPolity.get(r.polityId) ?? byPolity.set(r.polityId, []).get(r.polityId))?.push(r);
  /** Most frequent Wikidata id among a polity's rows. */
  const qidOf = (/** @type {typeof rows} */ rs) => {
    const n = new Map();
    for (const r of rs) if (r.qid) n.set(r.qid, (n.get(r.qid) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  };

  const qids = [...new Set([...byPolity.values()].map(qidOf).filter(Boolean))];
  const labels = await cached('polity-labels.json', () => fetchLabels(qids));
  const caps = await cached('polity-capitals.json', () => fetchCapitals(qids));

  // Cliopatria links some distinct polities to one Wikidata item (Eastern and Western
  // Gökturks -> Q205466). That item's Arabic label and capitals describe the umbrella entity,
  // so a polity sharing its QID uses them only if its own name is the item's English label.
  const qidUse = new Map();
  for (const rs of byPolity.values()) {
    const q = qidOf(rs);
    if (q) qidUse.set(q, (qidUse.get(q) ?? 0) + 1);
  }
  const norm = (/** @type {string} */ x) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

  const polities = [...byPolity].map(([id, rs]) => {
    const name = /** @type {string} */ (rs[0]?.name);
    const q0 = qidOf(rs);
    const usable = q0 && (qidUse.get(q0) === 1 || norm(labels[q0]?.en ?? '') === norm(name));
    const qid = usable ? q0 : null;
    const valid = { start: Math.min(...rs.map((r) => r.start)), end: Math.max(...rs.map((r) => r.end)) };
    const ar = /** @type {Record<string,string>} */ (AR_OVERRIDES)[id] ?? (qid ? labels[qid]?.ar : null) ?? null;
    const statements = (qid ? caps.byItem[qid] : null) ?? [];
    const capitals = statements
      .filter((/** @type {any} */ c) => caps.places[c.qid] && (statements.length === 1 || c.start !== null || c.end !== null))
      .map((/** @type {any} */ c) => {
        const place = caps.places[c.qid];
        const s = Math.max(valid.start, clampYear(noYear0(c.start ?? valid.start, 'start')));
        const e = Math.min(valid.end, clampYear(noYear0(c.end ?? valid.end, 'end')));
        return s <= e
          ? {
              name: { en: place.en ?? c.qid, ar: place.ar ?? null, ar_reviewed: false },
              lon: Math.round(place.lon * 1e4) / 1e4,
              lat: Math.round(place.lat * 1e4) / 1e4,
              valid: { start: s, end: e },
              wikidata_qid: c.qid,
            }
          : null;
      })
      .filter(Boolean);
    return {
      id,
      name: { en: name, ar, ar_reviewed: false },
      kind: kindFor(name),
      valid,
      color: /** @type {Record<string,string>} */ (COLORS)[id] ?? PALETTE[hash(id) % PALETTE.length],
      capitals,
      wikidata_qid: q0,
      seshat_id: rs.find((r) => r.seshat)?.seshat ?? null,
      ...AGENT,
      certainty: 'medium',
      source_ids: capitals.length || ar ? [SOURCE, 'wikidata'] : [SOURCE],
    };
  });
  const polityById = new Map(polities.map((p) => [p.id, p]));

  const snapshots = rows.map((r) => ({
    id: r.id,
    polity_id: r.polityId,
    valid: { start: r.start, end: r.end },
    feature_id: r.id,
    ...AGENT,
    certainty: certaintyFor(r.end),
    source_ids: [SOURCE],
  }));
  const stats = rows.map((r) => ({
    id: `area-${r.id}`,
    metric: 'area',
    scope: { kind: 'polity', id: r.polityId },
    at: { kind: 'span', start: { year: r.start }, end: { year: r.end } },
    value: r.area,
    range: null,
    unit: 'km2',
    method: 'computed',
    ...AGENT,
    certainty: certaintyFor(r.end),
    source_ids: [SOURCE],
  }));

  // Egypt country periods: rows containing Cairo; consecutive rows of one polity merge.
  /** @type {any[]} */
  const periods = [];
  for (const r of rows.filter((r) => contains(r.geometry, EGYPT.point)).sort((a, b) => a.start - b.start || a.end - b.end)) {
    const last = periods.findLast((x) => x.polity_id === r.polityId);
    if (last && r.start <= nextYear(last.valid.end)) {
      last.valid.end = Math.max(last.valid.end, r.end);
      continue;
    }
    periods.push({
      id: `egy-${r.polityId}-${yr(r.start)}`,
      iso: EGYPT.iso,
      polity_id: r.polityId,
      name: { ...polityById.get(r.polityId)?.name },
      valid: { start: r.start, end: r.end },
      summary: null,
      ...AGENT,
      certainty: certaintyFor(r.end),
      source_ids: [SOURCE],
    });
  }

  const write = (/** @type {string} */ table, /** @type {unknown[]} */ data) =>
    writeFileSync(join(ROOT, 'data', `${table}.json`), JSON.stringify(data, null, 2) + '\n');
  write('polities', polities.sort((a, b) => a.id.localeCompare(b.id)));
  write('border_snapshots', snapshots);
  // Keep stats from other sources (e.g. world population); replace Cliopatria areas.
  const otherStats = JSON.parse(readFileSync(join(ROOT, 'data', 'stats.json'), 'utf8')).filter(
    (/** @type {any} */ s) => !s.source_ids.includes(SOURCE),
  );
  write('stats', [...otherStats, ...stats]);
  write('country_periods', periods);
  const noAr = polities.filter((p) => !p.name.ar).length;
  console.log(`polities ${polities.length} (${noAr} without an Arabic label), snapshots ${snapshots.length}, egypt periods ${periods.length}`);
  console.log(`capitals: ${polities.filter((p) => p.capitals.length).length} polities have a dated or single capital`);
}

await main();
