/**
 * Region outlines for events whose location is an area, not a site.
 *
 * Events located through a region item (Wikidata P276 → Levant, Mesopotamia…) get
 * `place.scale: 'region'`. Where Natural Earth's geography regions (public domain, 1:10m)
 * have a polygon of the same region, it is simplified into public/data/regions/<id>.json and
 * referenced from `place.region` with its bbox: the camera fits the bbox and the map outlines
 * the region while the event is open. Regions without a sourced polygon keep `region: null`
 * (docs/data-gaps.md); nothing is drawn by hand.
 *
 *   node scripts/data/build-event-regions.mjs   (after fetch-event-places.mjs)
 *
 * Input: data/raw/ne/regions/ne_10m_geography_regions_polys.zip (downloaded if missing).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const RAW = join(ROOT, 'data/raw/ne/regions');
const ZIP = join(RAW, 'ne_10m_geography_regions_polys.zip');
const SHP = join(RAW, 'ne_10m_geography_regions_polys.shp');
const URL_ZIP = 'https://naciscdn.org/naturalearth/10m/physical/ne_10m_geography_regions_polys.zip';
const OUT = join(ROOT, 'public/data/regions');
const EVENTS = join(ROOT, 'data/events.json');

/** Wikidata items that are areas, not sites (the P276 locations of events). */
const REGION_ITEMS = {
  Q81483: null, // Levant: Natural Earth has only "Levant Coast" (a coastline), not the region
  Q31945: { id: 'arabian-peninsula', feature: 'ARABIAN PENINSULA' },
  Q2352322: null, // Khorasan: no Natural Earth region
  Q202311: null, // Roman Egypt (the province): no Natural Earth region
  Q11767: { id: 'mesopotamia', feature: 'Mesopotamia' },
};

if (!existsSync(ZIP)) {
  mkdirSync(RAW, { recursive: true });
  const res = await fetch(URL_ZIP, { headers: { 'user-agent': 'chronos-atlas-data-script/0.1' } });
  if (!res.ok) throw new Error(`download failed: ${res.status}`);
  writeFileSync(ZIP, Buffer.from(await res.arrayBuffer()));
}
if (!existsSync(SHP)) {
  // bsdtar (Windows 10+, macOS) reads zip; elsewhere unzip.
  try {
    execFileSync('tar', ['-xf', ZIP, '-C', RAW], { stdio: 'inherit' });
  } catch {
    execFileSync('unzip', ['-o', ZIP, '-d', RAW], { stdio: 'inherit' });
  }
}
const mapshaper = join(ROOT, 'node_modules/mapshaper/bin/mapshaper');
mkdirSync(OUT, { recursive: true });

const built = {};
for (const r of Object.values(REGION_ITEMS)) {
  if (!r || built[r.id]) continue;
  const file = join(OUT, `${r.id}.json`);
  execFileSync(
    process.execPath,
    [
      mapshaper,
      SHP,
      '-filter',
      `NAME === ${JSON.stringify(r.feature)}`,
      '-simplify',
      '15%',
      'keep-shapes',
      '-filter-fields',
      'NAME',
      '-o',
      file,
      'format=geojson',
      'precision=0.001',
      'force',
    ],
    { stdio: 'inherit' },
  );
  const gj = JSON.parse(readFileSync(file, 'utf8'));
  if (gj.features.length !== 1) {
    rmSync(file);
    throw new Error(`${r.feature}: expected 1 feature, got ${gj.features.length}`);
  }
  let [w, s, e, n] = [180, 90, -180, -90];
  const walk = (c) => {
    if (typeof c[0] === 'number') {
      w = Math.min(w, c[0]);
      e = Math.max(e, c[0]);
      s = Math.min(s, c[1]);
      n = Math.max(n, c[1]);
    } else c.forEach(walk);
  };
  walk(gj.features[0].geometry.coordinates);
  const round = (x) => Math.round(x * 1000) / 1000;
  built[r.id] = [w, s, e, n].map(round);
}

const today = new Date().toISOString().slice(0, 10);
const events = JSON.parse(readFileSync(EVENTS, 'utf8'));
const report = [];
for (const ev of events) {
  const p = ev.place;
  if (!p || !('wikidata' in p.source) || !(p.source.wikidata in REGION_ITEMS)) continue;
  const r = REGION_ITEMS[p.source.wikidata];
  const next = {
    ...p,
    scale: 'region',
    region: r
      ? { id: r.id, bbox: built[r.id], source_id: 'natural-earth', feature: r.feature }
      : null,
  };
  if (JSON.stringify(next) !== JSON.stringify(p)) ev.updated_at = today;
  ev.place = next;
  report.push(
    `${ev.id}: region ${r ? `${r.id} ${built[r.id].join(',')}` : '(no sourced outline)'}`,
  );
}
writeFileSync(EVENTS, JSON.stringify(events, null, 2) + '\n');
console.log(report.join('\n'));
