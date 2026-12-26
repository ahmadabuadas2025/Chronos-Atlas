// @ts-check
/**
 * Build the map's border files from Cliopatria v0.2.2 (CC BY 4.0) into public/data/geo/.
 * They are a build artefact (gitignored): `npm run geo:build` (or --if-missing, run before
 * dev and build) downloads the pinned, checksum-verified release when needed.
 *
 * Layout (all JSON, "cgeo" encoding: quantized, delta-encoded coordinates; see
 * lib/map/geoCodec.ts for the decoder):
 *   manifest.json                 version, inputs hash, levels, lod0 buckets
 *   lod0/<from>_<to>.json         world zoom: every snapshot in force during the bucket
 *                                 (one file per moment, each under the 300 KB budget)
 *   lod1/<snapshot>.json          regional zoom, one file per snapshot
 *   lod2/<snapshot>.json          close zoom (full source detail), one file per snapshot
 *   morph/lod<n>/<c>.json         morph plans by century of the morph's year: "from|to" -> part pairs (scripts/data/morph-match.mjs)
 *   lod{1,2}/index/<c>.json       per century c: [id, polity, start, end, minX, minY, maxX, maxY, bytes]
 *
 * Every feature: i id, p polity, s/e first/last year, c certainty (0 low, 1 medium, 2 high),
 * a area (km², Cliopatria), l label point [lon, lat] (most interior point), g polygons.
 */
import { ENCODING_VERSION, geoVersion } from './data-version.mjs';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import mapshaper from 'mapshaper';
import {
  certaintyFor,
  CLIOPATRIA,
  ensureRaw,
  loadRows,
  nextYear,
  prevYear,
  ROOT,
} from './cliopatria.mjs';
import { consecutivePairs, matchParts } from './morph-match.mjs';

const OUT = join(ROOT, 'public', 'data', 'geo');
const LODS = [
  { lod: 0, minzoom: 0, simplify: '-simplify 5% keep-shapes', scale: 100 },
  { lod: 1, minzoom: 3, simplify: '-simplify 25% keep-shapes', scale: 1000 },
  { lod: 2, minzoom: 5, simplify: '', scale: 10000 },
];
/** Raw bytes per lod0 file: one moment at world zoom loads one file. */
const LOD0_BUDGET = 290_000;

/** Quantize and delta-encode one ring (closing point dropped; the decoder closes it). */
export function encodeRing(/** @type {number[][]} */ ring, /** @type {number} */ scale) {
  const out = [];
  let px = 0;
  let py = 0;
  const pts =
    ring.length > 1 && ring[0]?.[0] === ring.at(-1)?.[0] && ring[0]?.[1] === ring.at(-1)?.[1]
      ? ring.slice(0, -1)
      : ring;
  for (const [x, y] of pts) {
    const qx = Math.round(/** @type {number} */ (x) * scale);
    const qy = Math.round(/** @type {number} */ (y) * scale);
    if (out.length && qx === px && qy === py) continue;
    out.push(qx - px, qy - py);
    px = qx;
    py = qy;
  }
  return out;
}

/** GeoJSON geometry -> array of polygons, each an array of encoded rings. */
export function encodeGeometry(/** @type {any} */ g, /** @type {number} */ scale) {
  const polys =
    g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : [];
  return polys
    .map((/** @type {number[][][]} */ p) =>
      p.map((r) => encodeRing(r, scale)).filter((r) => r.length >= 6),
    )
    .filter((/** @type {number[][]} */ p) => p.length > 0);
}

function bboxOf(/** @type {any} */ g) {
  let b = [Infinity, Infinity, -Infinity, -Infinity];
  const walk = (/** @type {any} */ a) => {
    if (typeof a[0] === 'number')
      b = [Math.min(b[0], a[0]), Math.min(b[1], a[1]), Math.max(b[2], a[0]), Math.max(b[3], a[1])];
    else a.forEach(walk);
  };
  if (g) walk(g.coordinates);
  return b.map((v) => Math.round(v * 100) / 100);
}

const century = (/** @type {number} */ y) => Math.floor(y / 100);

async function main() {
  const ifMissing = process.argv.includes('--if-missing');
  // Deployed builds read the border files from the CDN (DATA_CDN_URL), where CI puts them
  // (.github/workflows/data-cdn.yml): never build them there.
  if (ifMissing && process.env.DATA_CDN_URL) {
    console.log('Border files come from DATA_CDN_URL; not built here.');
    return;
  }
  const inputs = geoVersion();
  const manifestPath = join(OUT, 'manifest.json');
  if (
    ifMissing &&
    existsSync(manifestPath) &&
    JSON.parse(readFileSync(manifestPath, 'utf8')).inputs === inputs
  ) {
    console.log('Border files are up to date.');
    return;
  }

  await ensureRaw();
  const rows = loadRows();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const fc = JSON.stringify({
    type: 'FeatureCollection',
    features: rows.map((r) => ({
      type: 'Feature',
      properties: { id: r.id },
      geometry: r.geometry,
    })),
  });
  console.log(`${rows.length} snapshots; label points …`);
  const pts = await mapshaper.applyCommands(
    '-i in.json -simplify 25% keep-shapes -points inner -o out.json format=geojson precision=0.01',
    { 'in.json': fc },
  );
  /** @type {Map<string, number[]>} */
  const labelAt = new Map(
    JSON.parse(pts['out.json'])
      .features.filter((/** @type {any} */ f) => f.geometry)
      .map((/** @type {any} */ f) => [f.properties.id, f.geometry.coordinates]),
  );

  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  /** @type {any} */
  const manifest = {
    version: ENCODING_VERSION,
    inputs,
    source: { id: 'cliopatria', version: CLIOPATRIA.version, license: 'CC BY 4.0' },
    lods: LODS.map(({ lod, minzoom, scale }) => ({ lod, minzoom, scale })),
    lod0: [],
  };

  for (const L of LODS) {
    console.log(`lod${L.lod} …`);
    const out = await mapshaper.applyCommands(
      `-i in.json ${L.simplify} -o out.json format=geojson`,
      { 'in.json': fc },
    );
    const feats = JSON.parse(out['out.json']).features.map((/** @type {any} */ f) => {
      const r = /** @type {any} */ (byId.get(f.properties.id));
      const c = certaintyFor(r.end);
      const g = encodeGeometry(f.geometry, L.scale);
      const body = JSON.stringify({
        i: r.id,
        p: r.polityId,
        s: r.start,
        e: r.end,
        c: c === 'low' ? 0 : c === 'medium' ? 1 : 2,
        a: r.area,
        l: labelAt.get(r.id) ?? null,
        g,
      });
      return {
        id: r.id,
        polity: r.polityId,
        s: r.start,
        e: r.end,
        bbox: bboxOf(f.geometry),
        body,
        g,
      };
    });

    // Morph plans for consecutive snapshots of one polity, where the change is simple; one
    // file per century of the second snapshot's start (the year the morph plays).
    /** @type {Map<number, Record<string, number[]>>} */
    const plans = new Map();
    const featById = new Map(feats.map((/** @type {any} */ f) => [f.id, f]));
    const pairs = consecutivePairs(feats, nextYear);
    let planned = 0;
    for (const [a, b] of pairs) {
      const to = /** @type {any} */ (featById.get(b));
      const plan = matchParts(/** @type {any} */ (featById.get(a)).g, to.g);
      if (!plan) continue;
      const c = century(to.s);
      (plans.get(c) ?? plans.set(c, {}).get(c))[`${a}|${b}`] = plan;
      planned++;
    }
    mkdirSync(join(OUT, 'morph', `lod${L.lod}`), { recursive: true });
    let biggest = 0;
    for (const [c, body] of plans) {
      const text = JSON.stringify(body);
      biggest = Math.max(biggest, text.length);
      writeFileSync(join(OUT, 'morph', `lod${L.lod}`, `${c}.json`), text);
    }
    console.log(
      `  morph plans: ${planned} of ${pairs.length} pairs, largest century ${(biggest / 1024).toFixed(0)} KB`,
    );

    if (L.lod === 0) {
      // Time buckets: split at snapshot changes, each file under the budget.
      const cuts = [...new Set(feats.flatMap((/** @type {any} */ f) => [f.s, nextYear(f.e)]))].sort(
        (a, b) => a - b,
      );
      const sizeOf = (/** @type {number} */ a, /** @type {number} */ b) =>
        feats.reduce(
          (n, /** @type {any} */ f) => (f.s <= b && f.e >= a ? n + f.body.length + 1 : n),
          30,
        );
      let a = cuts[0];
      mkdirSync(join(OUT, 'lod0'), { recursive: true });
      for (let k = 1; k < cuts.length; k++) {
        const b = prevYear(cuts[k]);
        const nextB = k + 1 < cuts.length ? prevYear(cuts[k + 1]) : null;
        if (nextB !== null && sizeOf(a, nextB) <= LOD0_BUDGET) continue;
        const inside = feats.filter((/** @type {any} */ f) => f.s <= b && f.e >= a);
        const body = `{"v":${ENCODING_VERSION},"q":${L.scale},"f":[${inside.map((/** @type {any} */ f) => f.body).join(',')}]}`;
        writeFileSync(join(OUT, 'lod0', `${a}_${b}.json`), body);
        manifest.lod0.push([a, b, body.length]);
        a = cuts[k];
      }
      const max = Math.max(...manifest.lod0.map((/** @type {number[]} */ x) => x[2]));
      console.log(`  ${manifest.lod0.length} buckets, largest ${(max / 1024).toFixed(0)} KB`);
    } else {
      mkdirSync(join(OUT, `lod${L.lod}`, 'index'), { recursive: true });
      /** @type {Map<number, any[]>} */
      const chunks = new Map();
      let total = 0;
      for (const f of feats) {
        const body = `{"v":${ENCODING_VERSION},"q":${L.scale},"f":[${f.body}]}`;
        writeFileSync(join(OUT, `lod${L.lod}`, `${f.id}.json`), body);
        total += body.length;
        for (let c = century(f.s); c <= century(f.e); c++)
          (chunks.get(c) ?? chunks.set(c, []).get(c))?.push([
            f.id,
            f.polity,
            f.s,
            f.e,
            ...f.bbox,
            body.length,
          ]);
      }
      for (const [c, entries] of chunks)
        writeFileSync(join(OUT, `lod${L.lod}`, 'index', `${c}.json`), JSON.stringify(entries));
      console.log(
        `  ${feats.length} files, ${(total / 1e6).toFixed(1)} MB, ${chunks.size} century indexes`,
      );
    }
  }
  writeFileSync(manifestPath, JSON.stringify(manifest));
  console.log('Border files written to public/data/geo/.');
}

if (process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1]))
  await main();
