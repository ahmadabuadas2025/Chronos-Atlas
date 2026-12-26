// @ts-check
/**
 * Cliopatria (Seshat Global History Databank, CC BY 4.0): the pinned download and the row
 * reading shared by import-cliopatria.mjs (data tables) and build-geo.mjs (border files), so
 * snapshot and polity ids always agree.
 *
 * - Our calendar has no year 0: a row ending in "0" ends in 1 BCE; a row starting in "0"
 *   starts in 1 CE.
 * - Names in parentheses are Cliopatria "relation" rows (overlords); they are skipped.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const RAW_DIR = join(ROOT, 'data', 'raw', 'cliopatria');
export const RAW = join(RAW_DIR, 'cliopatria.geojson');
export const CLIOPATRIA = {
  version: 'v0.2.2',
  url: 'https://github.com/Seshat-Global-History-Databank/cliopatria/raw/v0.2.2/cliopatria.geojson.zip',
  sha256: '20d8e38baf8ea958d149883bc9b8e10f72c703bfdc79cb655b4fe16534c2f003',
};

/** Download (once) and verify the pinned release, then unzip it. */
export async function ensureRaw() {
  if (existsSync(RAW)) return;
  mkdirSync(RAW_DIR, { recursive: true });
  const zipPath = join(RAW_DIR, 'cliopatria.geojson.zip');
  if (!existsSync(zipPath)) {
    console.log(`Downloading Cliopatria ${CLIOPATRIA.version} …`);
    const res = await fetch(CLIOPATRIA.url);
    if (!res.ok) throw new Error(`Cliopatria download failed: ${res.status}`);
    writeFileSync(zipPath, Buffer.from(await res.arrayBuffer()));
  }
  const zip = readFileSync(zipPath);
  const sha = createHash('sha256').update(zip).digest('hex');
  if (sha !== CLIOPATRIA.sha256)
    throw new Error(`Cliopatria checksum mismatch (${sha}); refusing to use it`);
  const files = unzipSync(new Uint8Array(zip), { filter: (f) => f.name.endsWith('.geojson') });
  const entry = Object.values(files)[0];
  if (!entry) throw new Error('cliopatria.geojson not found in the zip');
  writeFileSync(RAW, entry);
}

export const slugify = (/** @type {string} */ s) =>
  s
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
export const yr = (/** @type {number} */ y) => (y < 0 ? `${-y}bce` : `${y}`);
export const nextYear = (/** @type {number} */ y) => (y === -1 ? 1 : y + 1);
export const prevYear = (/** @type {number} */ y) => (y === 1 ? -1 : y - 1);
const fixFrom = (/** @type {number} */ y) => (y === 0 ? 1 : y);
const fixTo = (/** @type {number} */ y) => (y === 0 ? -1 : y);
/** Snapshots ending before 1000 BCE are low certainty; later ones medium. */
export const certaintyFor = (/** @type {number} */ end) => (end < -1000 ? 'low' : 'medium');

/**
 * @typedef {{ id: string; polityId: string; name: string; qid: string | null; start: number;
 *   end: number; area: number; seshat: string | null; geometry: any }} Row
 */

/**
 * Every polity row, with stable ids: polity = slug of the name (a collision gets the Wikidata
 * id appended); snapshot = `${polity}-${start}-${end}` (numbered if repeated).
 * @returns {Row[]}
 */
export function loadRows() {
  /** @type {{ features: any[] }} */
  const raw = JSON.parse(readFileSync(RAW, 'utf8'));
  const base = raw.features
    .filter(
      (f) => f.properties.Type === 'POLITY' && f.geometry && !f.properties.Name.startsWith('('),
    )
    .map((f) => ({
      p: f.properties,
      geometry: f.geometry,
      start: fixFrom(f.properties.FromYear),
      end: fixTo(f.properties.ToYear),
    }))
    .filter((r) => r.start <= r.end);

  /** @type {Map<string, any[]>} */
  const byName = new Map();
  for (const r of base) (byName.get(r.p.Name) ?? byName.set(r.p.Name, []).get(r.p.Name))?.push(r);
  /** @type {Map<string, string>} */
  const polityIdOf = new Map();
  const taken = new Set();
  for (const name of [...byName.keys()].sort()) {
    let id = slugify(name);
    if (taken.has(id)) id = `${id}-${String(byName.get(name)?.[0].p.Wikidata).toLowerCase()}`;
    taken.add(id);
    polityIdOf.set(name, id);
  }

  const seen = new Set();
  return base
    .sort((a, b) => a.start - b.start || a.p.Name.localeCompare(b.p.Name) || a.end - b.end)
    .map((r) => {
      const polityId = /** @type {string} */ (polityIdOf.get(r.p.Name));
      let id = `${polityId}-${yr(r.start)}-${yr(r.end)}`;
      for (let n = 2; seen.has(id); n++) id = `${polityId}-${yr(r.start)}-${yr(r.end)}-${n}`;
      seen.add(id);
      return {
        id,
        polityId,
        name: r.p.Name,
        qid: r.p.Wikidata || null,
        start: r.start,
        end: r.end,
        area: Math.round(r.p.Area),
        seshat: r.p.SeshatID || null,
        geometry: r.geometry,
      };
    });
}

/** Point in (multi)polygon, holes respected. */
export function contains(/** @type {any} */ g, /** @type {[number, number]} */ [x, y]) {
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

/** A polity counts for a country when its territory covers at least this share of it. */
export const COVERAGE_MIN = 0.15;

/**
 * Ruling periods of a modern country by area: every Cliopatria row whose territory covers at
 * least COVERAGE_MIN of the country's modern area (`share(row)`, 0…1, computed by the caller
 * with turf at the coarse zoom level), merged per polity while consecutive. Overlapping
 * polities (an empire and a rival, two kingdoms sharing the land) each get a period.
 * `coverage` keeps the share per row span ([start, end, share]) so the UI can tell which one
 * held the most at any moment.
 *
 * @param {Row[]} rows
 * @param {string} iso
 * A row also counts, whatever its share, when its territory holds one of the country's
 * capitals (`holds(row)`: the modern capital or one of data/historical_capitals.json), so
 * Old Kingdom Egypt (the Nile valley, 9% of today's area) keeps its place through Memphis.
 *
 * @param {(r: Row) => number} share
 * @param {(polityId: string) => any} nameOf
 * @param {Record<string, unknown>} agent
 * @param {(r: Row) => string[]} [holds]
 */
export function countryPeriods(rows, iso, share, nameOf, agent, holds = () => []) {
  /** @type {any[]} */
  const periods = [];
  const covering = rows
    .map((r) => ({ r, f: share(r), h: holds(r) }))
    .filter((x) => x.f >= COVERAGE_MIN || x.h.length > 0)
    .sort((a, b) => a.r.start - b.r.start || a.r.end - b.r.end);
  for (const { r, f, h } of covering) {
    const pct = Math.round(f * 100) / 100;
    const last = periods.findLast((x) => x.polity_id === r.polityId);
    if (last && r.start <= nextYear(last.valid.end)) {
      last.valid.end = Math.max(last.valid.end, r.end);
      last.certainty = certaintyFor(last.valid.end);
      last.coverage.push([r.start, r.end, pct]);
      for (const c of h) if (!last.holds.includes(c)) last.holds.push(c);
      continue;
    }
    periods.push({
      id: `${iso}-${r.polityId}-${yr(r.start)}`,
      iso,
      polity_id: r.polityId,
      name: { ...nameOf(r.polityId) },
      valid: { start: r.start, end: r.end },
      coverage: [[r.start, r.end, pct]],
      holds: [...h],
      summary: null,
      ...agent,
      certainty: certaintyFor(r.end),
      source_ids: ['cliopatria'],
    });
  }
  return periods;
}

/** Keep `updated_at` of records whose content did not change (no churn on re-runs). */
export function keepDates(/** @type {any[]} */ next, /** @type {any[]} */ prev) {
  const old = new Map(prev.map((r) => [r.id, r]));
  const strip = (/** @type {any} */ r) => JSON.stringify({ ...r, updated_at: null });
  return next.map((r) => {
    const o = old.get(r.id);
    return o && strip(o) === strip(r) ? { ...r, updated_at: o.updated_at } : r;
  });
}
