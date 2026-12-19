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
import { concave, convex, featureCollection, point, truncate } from '@turf/turf';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const RAW = join(ROOT, 'data/raw/ne/regions');
const ZIP = join(RAW, 'ne_10m_geography_regions_polys.zip');
const SHP = join(RAW, 'ne_10m_geography_regions_polys.shp');
const URL_ZIP = 'https://naciscdn.org/naturalearth/10m/physical/ne_10m_geography_regions_polys.zip';
const OUT = join(ROOT, 'public/data/regions');
const EVENTS = join(ROOT, 'data/events.json');

/** Wikidata items that are areas, not sites (the P276 locations of events). */
const REGION_ITEMS = {
  // Levant and Khorasan: Natural Earth has no region (only "Levant Coast", a coastline).
  // al-Ṯurayyā assigns each of its places to a province (Cornu's atlas); the outline is
  // the concave hull of those places. Shown only when ENABLE_ALTHURAYYA is on (the client
  // hides regions whose source is disabled).
  Q81483: { id: 'althurayya-sham', province: 'Sham' },
  Q31945: { id: 'arabian-peninsula', feature: 'ARABIAN PENINSULA' },
  Q2352322: { id: 'althurayya-khurasan', province: 'Khurasan' },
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
const bboxOf = (geometry) => {
  let [w, s, e, n] = [180, 90, -180, -90];
  const walk = (c) => {
    if (typeof c[0] === 'number') {
      w = Math.min(w, c[0]);
      e = Math.max(e, c[0]);
      s = Math.min(s, c[1]);
      n = Math.max(n, c[1]);
    } else c.forEach(walk);
  };
  walk(geometry.coordinates);
  const round = (x) => Math.round(x * 1000) / 1000;
  return [w, s, e, n].map(round);
};

// al-Ṯurayyā provinces: concave hull of the places assigned to them (max edge 350 km,
// so a lone outlier does not stretch the shape across a desert; convex hull if that fails).
const TH_PLACES = join(ROOT, 'data', 'raw', 'thurayya', 'places.geojson');
for (const r of Object.values(REGION_ITEMS)) {
  if (!r?.province || built[r.id]) continue;
  if (!existsSync(TH_PLACES))
    throw new Error('run npm run data:import:overlays first (al-Thurayya places)');
  const places = JSON.parse(readFileSync(TH_PLACES, 'utf8')).features.filter(
    (f) => f.properties.cornuData?.region_code === r.province,
  );
  const pts = featureCollection(places.map((f) => point(f.geometry.coordinates)));
  const hull = concave(pts, { maxEdge: 350, units: 'kilometers' }) ?? convex(pts);
  const shape = truncate(hull, { precision: 3, coordinates: 2 });
  shape.properties = { NAME: r.province, places: places.length };
  writeFileSync(join(OUT, `${r.id}.json`), JSON.stringify(featureCollection([shape])));
  built[r.id] = bboxOf(shape.geometry);
  r.feature = `${r.province} (${places.length} places)`;
}

for (const r of Object.values(REGION_ITEMS)) {
  if (!r || r.province || built[r.id]) continue;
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
  built[r.id] = bboxOf(gj.features[0].geometry);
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
      ? r.province
        ? {
            id: r.id,
            bbox: built[r.id],
            source_id: 'althurayya',
            feature: r.feature,
            method: 'hull',
          }
        : {
            id: r.id,
            bbox: built[r.id],
            source_id: 'natural-earth',
            feature: r.feature,
            method: 'outline',
          }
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
