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
  if (sha !== CLIOPATRIA.sha256) throw new Error(`Cliopatria checksum mismatch (${sha}); refusing to use it`);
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
    .filter((f) => f.properties.Type === 'POLITY' && f.geometry && !f.properties.Name.startsWith('('))
    .map((f) => ({ p: f.properties, geometry: f.geometry, start: fixFrom(f.properties.FromYear), end: fixTo(f.properties.ToYear) }))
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
