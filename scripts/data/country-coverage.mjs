// @ts-check
/**
 * Share of each modern country's area covered by each Cliopatria row (0…1), for the
 * area-based ruling periods (cliopatria.mjs countryPeriods). Computed with turf on the rows
 * simplified as at the coarse zoom level (lod0: mapshaper 5%, keep-shapes) against the
 * Natural Earth 1:50m border (public/data/countries/<iso>.json). Slow (turf intersections),
 * so cached in data/raw/cache/country-coverage.json under a hash of every input.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { area, bbox, featureCollection, intersect } from '@turf/turf';
import mapshaper from 'mapshaper';
import { CLIOPATRIA, ROOT } from './cliopatria.mjs';

const CACHE = join(ROOT, 'data', 'raw', 'cache', 'country-coverage.json');
const SIMPLIFY = '-simplify 5% keep-shapes';

/** @param {any} a @param {any} b */
const overlaps = (a, b) => a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3];

/**
 * @param {{ id: string; geometry: any }[]} rows
 * @param {string[]} isos
 * @returns {Promise<Map<string, Map<string, number>>>} iso → row id → share
 */
export async function countryCoverage(rows, isos) {
  const borders = isos.map((iso) => {
    const text = readFileSync(join(ROOT, 'public', 'data', 'countries', `${iso}.json`), 'utf8');
    const fc = JSON.parse(text);
    const f = fc.type === 'FeatureCollection' ? fc.features[0] : fc;
    return { iso, text, f, box: bbox(f), km2: area(f) };
  });
  const self = readFileSync(new URL(import.meta.url), 'utf8');
  const key = createHash('sha256')
    .update(
      `${CLIOPATRIA.sha256}|${SIMPLIFY}|${self}|${borders.map((b) => b.iso + b.text).join('|')}`,
    )
    .digest('hex')
    .slice(0, 16);
  if (existsSync(CACHE)) {
    const c = JSON.parse(readFileSync(CACHE, 'utf8'));
    if (c.key === key) {
      console.log('country coverage: cached');
      return new Map(
        Object.entries(c.shares).map(([iso, m]) => [
          iso,
          new Map(Object.entries(/** @type {any} */ (m))),
        ]),
      );
    }
  }

  // Only rows near some country, simplified once like lod0.
  const near = rows.filter((r) => {
    if (!r.geometry) return false;
    const b = bbox(r.geometry);
    return borders.some((c) => overlaps(b, c.box));
  });
  const fc = JSON.stringify({
    type: 'FeatureCollection',
    features: near.map((r) => ({
      type: 'Feature',
      properties: { id: r.id },
      geometry: r.geometry,
    })),
  });
  const out = await mapshaper.applyCommands(`-i in.json ${SIMPLIFY} -o out.json format=geojson`, {
    'in.json': fc,
  });
  const simple = JSON.parse(out['out.json']).features.filter((/** @type {any} */ f) => f.geometry);

  /** @type {Record<string, Record<string, number>>} */
  const shares = {};
  let failed = 0;
  for (const c of borders) {
    shares[c.iso] = {};
    for (const f of simple) {
      if (!overlaps(bbox(f), c.box)) continue;
      let part = null;
      try {
        part = intersect(featureCollection([c.f, f]));
      } catch {
        failed++;
        continue;
      }
      if (!part) continue;
      const share = Math.min(1, area(part) / c.km2);
      if (share >= 0.005) shares[c.iso][f.properties.id] = Math.round(share * 10000) / 10000;
    }
    console.log(`country coverage: ${c.iso} ${Object.keys(shares[c.iso]).length} rows`);
  }
  if (failed)
    console.warn(
      `country coverage: ${failed} intersections failed (invalid geometry); counted as no coverage`,
    );
  mkdirSync(dirname(CACHE), { recursive: true });
  writeFileSync(CACHE, JSON.stringify({ key, shares }));
  return new Map(Object.entries(shares).map(([iso, m]) => [iso, new Map(Object.entries(m))]));
}
