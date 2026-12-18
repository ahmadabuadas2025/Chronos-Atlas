// @ts-check
/**
 * Basemap land polygons from Natural Earth (public domain) into public/data/base/:
 * land-110m.json (world zoom) and land-50m.json (zoomed in). Small, so they are committed.
 *
 *   node scripts/data/import-basemap.mjs
 *
 * Modern coastlines: the map shows today's land outline under historical borders.
 */
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import mapshaper from 'mapshaper';
import { ROOT } from './cliopatria.mjs';

const RAW = join(ROOT, 'data', 'raw', 'ne');
const BASE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson';
const OUT = join(ROOT, 'public', 'data', 'base');

for (const [scale, simplify, precision] of [
  ['110m', '-simplify 60% keep-shapes', '0.01'],
  ['50m', '-simplify 35% keep-shapes', '0.001'],
]) {
  const file = join(RAW, `ne_${scale}_land.geojson`);
  if (!existsSync(file)) {
    mkdirSync(RAW, { recursive: true });
    const res = await fetch(`${BASE}/ne_${scale}_land.geojson`);
    if (!res.ok) throw new Error(`Natural Earth download failed: ${res.status}`);
    writeFileSync(file, await res.text());
  }
  const out = await mapshaper.applyCommands(
    `-i in.json ${simplify} -filter-fields '' -o out.json format=geojson precision=${precision}`,
    { 'in.json': readFileSync(file, 'utf8') },
  );
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, `land-${scale}.json`), out['out.json']);
  console.log(`land-${scale}.json: ${(Buffer.byteLength(out['out.json']) / 1024).toFixed(0)} KB`);
}
