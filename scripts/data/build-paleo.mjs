#!/usr/bin/env node
/**
 * Deep-time scene C (the changing Earth): paleogeography for the globe.
 *
 *   node scripts/data/build-paleo.mjs          fetch what is missing into data/raw/paleo, then build
 *   node scripts/data/build-paleo.mjs --build  build only (from the cache)
 *
 * Inputs (cached in data/raw/paleo/, gitignored):
 * - Coastlines reconstructed by the GPlates Web Service (gws.gplates.org, The University of
 *   Sydney / EarthByte) with the MERDITH2021 plate model (Merdith et al. 2021, Earth-Science
 *   Reviews 214, 103477; model files CC BY 4.0, Zenodo 10.5281/zenodo.10346399). Snapshots
 *   every 50 Myr from 1 Ga, every 10 Myr from 250 Ma, every 1 Myr from 10 Ma.
 * - Two places reconstructed to the time of their event (Chicxulub at 66 Ma, Ischigualasto at
 *   230 Ma) with the same model.
 * - ETOPO1 Ice Surface (NOAA NGDC; Amante & Eakins 2009), sampled every 0.25 degrees through
 *   NOAA's ERDDAP, for the shores of the last ice age.
 * - The Late Pleistocene sea level stack (Spratt & Lisiecki 2016, Climate of the Past 12,
 *   1079-1092, CC BY 3.0), from NOAA's paleoclimatology archive.
 *
 * Output (public/data/paleo/, committed; synced to R2 by data-cdn with the overlays when its
 * secrets exist): one land mask per snapshot (<model>/<Ma>.png, equirectangular 1024x512,
 * white = land), shelf.png (depth below today's sea level, 0-200 m, for the ice-age shores),
 * manifest.json (times, credits, reconstructed places, the sea level curve 0-430 ka with its
 * 95% range).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const RAW = 'data/raw/paleo';
const OUT = 'public/data/paleo';
const MODEL = 'MERDITH2021';
const UA = { 'User-Agent': 'research-script/1.0' };
const GWS = 'https://gws.gplates.org';
const ETOPO =
  'https://coastwatch.pfeg.noaa.gov/erddap/griddap/etopo180.esriAscii?altitude%5B(-90):15:(90)%5D%5B(-180):15:(180)%5D';
const SEA =
  'https://www.ncei.noaa.gov/pub/data/paleo/contributions_by_author/spratt2016/spratt2016.txt';

/** Snapshot times in Ma, oldest first. */
export function snapshotTimes() {
  const t = new Set();
  for (let m = 1000; m >= 250; m -= 50) t.add(m);
  for (let m = 250; m >= 10; m -= 10) t.add(m);
  for (let m = 10; m >= 0; m -= 1) t.add(m);
  return [...t].sort((a, b) => b - a);
}

const SITES = [
  { id: 'chicxulub', lon: -89.5167, lat: 21.4, ma: 66, wikidata: 'Q55816' },
  { id: 'ischigualasto', lon: -67.9118, lat: -30.1168, ma: 230, wikidata: 'Q639503' },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function fetchText(url) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(url, { headers: UA });
    if (r.ok) return r.text();
    await sleep(2000 * (i + 1));
  }
  throw new Error(`fetch failed: ${url}`);
}

async function fetchAll() {
  mkdirSync(`${RAW}/${MODEL}`, { recursive: true });
  for (const ma of snapshotTimes()) {
    const f = `${RAW}/${MODEL}/${ma}.geojson`;
    if (existsSync(f)) continue;
    process.stdout.write(`coastlines ${ma} Ma\n`);
    writeFileSync(f, await fetchText(`${GWS}/reconstruct/coastlines/?time=${ma}&model=${MODEL}`));
    await sleep(800);
  }
  const sitesFile = `${RAW}/sites-${MODEL}.json`;
  if (!existsSync(sitesFile)) {
    const out = [];
    for (const s of SITES) {
      const j = JSON.parse(
        await fetchText(
          `${GWS}/reconstruct/reconstruct_points/?points=${s.lon},${s.lat}&time=${s.ma}&model=${MODEL}`,
        ),
      );
      const [lon, lat] = j.coordinates[0];
      out.push({ ...s, then: { lon, lat } });
      await sleep(800);
    }
    writeFileSync(sitesFile, JSON.stringify(out, null, 1));
  }
  if (!existsSync(`${RAW}/etopo-0.25.asc`)) {
    process.stdout.write('ETOPO1 (0.25 degrees)\n');
    writeFileSync(`${RAW}/etopo-0.25.asc`, await fetchText(ETOPO));
  }
  if (!existsSync(`${RAW}/spratt2016.txt`))
    writeFileSync(`${RAW}/spratt2016.txt`, await fetchText(SEA));
}

const W = 1024;
const H = 512;
const px = (lon) => ((lon + 180) / 360) * W;
const py = (lat) => ((90 - lat) / 180) * H;

/** A ring as an SVG path; rings crossing the antimeridian are split by the service already. */
function ringPath(ring) {
  let d = '';
  ring.forEach(([lon, lat], i) => {
    d += `${i ? 'L' : 'M'}${px(lon).toFixed(1)} ${py(lat).toFixed(1)}`;
  });
  return d + 'Z';
}

async function landMask(geojson) {
  let d = '';
  for (const f of geojson.features) {
    const g = f.geometry;
    if (!g) continue;
    const polys =
      g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const p of polys) for (const ring of p) d += ringPath(ring);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="#000"/><path d="${d}" fill="#fff" fill-rule="evenodd"/></svg>`;
  return sharp(Buffer.from(svg))
    .grayscale()
    .png({ compressionLevel: 9, palette: true, colours: 16 })
    .toBuffer();
}

/** ETOPO grid -> 8-bit image: 255 = land today, 0..200 = metres below today's sea level (200 = 0 m). */
async function shelf() {
  const lines = readFileSync(`${RAW}/etopo-0.25.asc`, 'utf8').split('\n');
  const head = {};
  let i = 0;
  for (; i < lines.length; i++) {
    const m = lines[i].trim().match(/^([a-zA-Z_]+)\s+(-?[\d.]+)$/);
    if (!m) break;
    head[m[1].toLowerCase()] = Number(m[2]);
  }
  const cols = head.ncols;
  const rows = head.nrows;
  const buf = Buffer.alloc(cols * rows);
  for (let r = 0; r < rows; r++) {
    const vals = lines[i + r].trim().split(/\s+/).map(Number);
    for (let c = 0; c < cols; c++) {
      const z = vals[c];
      buf[r * cols + c] = z >= 0 ? 255 : Math.max(0, Math.round(200 + z));
    }
  }
  return sharp(buf, { raw: { width: cols, height: rows, channels: 1 } })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** Spratt & Lisiecki 2016, short (7-record) stack, 0-430 ka: [ka, metres, low95, high95]. */
function seaLevel() {
  const rows = readFileSync(`${RAW}/spratt2016.txt`, 'utf8')
    .split('\n')
    .filter((l) => /^\d/.test(l))
    .map((l) => l.trim().split(/\s+/).map(Number));
  return rows
    .filter((r) => r[0] <= 430 && r.slice(0, 5).every(Number.isFinite))
    .map((r) => [r[0], r[1], r[3], r[4]]);
}

async function build() {
  mkdirSync(`${OUT}/${MODEL.toLowerCase()}`, { recursive: true });
  const times = snapshotTimes();
  const hash = createHash('sha256');
  for (const ma of times) {
    const png = await landMask(JSON.parse(readFileSync(`${RAW}/${MODEL}/${ma}.geojson`, 'utf8')));
    hash.update(png);
    writeFileSync(`${OUT}/${MODEL.toLowerCase()}/${ma}.png`, png);
  }
  const sh = await shelf();
  hash.update(sh);
  writeFileSync(`${OUT}/shelf.png`, sh);
  const sites = JSON.parse(readFileSync(`${RAW}/sites-${MODEL}.json`, 'utf8'));
  const sea = seaLevel();
  hash.update(JSON.stringify([sea, sites]));
  const manifest = {
    version: hash.digest('hex').slice(0, 12),
    model: {
      id: MODEL,
      dir: MODEL.toLowerCase(),
      times,
      size: [W, H],
      source_id: 'merdith-2021',
      service: GWS,
    },
    shelf: { file: 'shelf.png', source_id: 'etopo1', zero: 200 },
    sea_level: { source_id: 'spratt-2016', columns: ['ka', 'm', 'low95', 'high95'], rows: sea },
    sites: sites.map((s) => ({
      id: s.id,
      ma: s.ma,
      today: { lon: s.lon, lat: s.lat },
      then: s.then,
      wikidata: s.wikidata,
    })),
  };
  writeFileSync(`${OUT}/manifest.json`, JSON.stringify(manifest) + '\n');
  process.stdout.write(`paleo ${manifest.version}: ${times.length} snapshots\n`);
}

if (!process.argv.includes('--build')) await fetchAll();
await build();
