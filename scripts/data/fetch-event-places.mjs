// @ts-check
/**
 * Event locations from Wikidata (CC0): the event's own coordinates (P625), else the
 * coordinates of its location (P276 → P625). Writes `place` on events in data/events.json:
 *   { name: {en, ar, ar_reviewed} | null, lon, lat, source: { wikidata: <item with the P625>, property } }
 * `property` says where the point came from: "P625" (the event item) or "P276" (its location).
 * Events without a Wikidata item or without either property keep `place: null`
 * (listed in docs/data-gaps.md; `validate:data` warns).
 *
 *   node scripts/data/fetch-event-places.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FILE = join(ROOT, 'data', 'events.json');
const UA = 'chronos-atlas-data-script/0.1 (open-source history atlas)';

/** @param {string[]} ids */
async function entities(ids) {
  /** @type {Record<string, any>} */
  const out = {};
  for (let i = 0; i < ids.length; i += 50) {
    const url = `https://www.wikidata.org/w/api.php?${new URLSearchParams({
      action: 'wbgetentities',
      ids: ids.slice(i, i + 50).join('|'),
      props: 'claims|labels',
      languages: 'en|ar',
      format: 'json',
    })}`;
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    Object.assign(out, (await res.json()).entities);
    await new Promise((r) => setTimeout(r, 300));
  }
  return out;
}

/** Best-ranked values of a property (preferred, else normal; never deprecated). */
function values(e, prop) {
  const claims = (e?.claims?.[prop] ?? []).filter((c) => c.rank !== 'deprecated');
  const pref = claims.filter((c) => c.rank === 'preferred');
  return (pref.length ? pref : claims).map((c) => c.mainsnak?.datavalue?.value).filter(Boolean);
}

const coord = (e) => {
  const v = values(e, 'P625').find((v) => v.globe === 'http://www.wikidata.org/entity/Q2');
  return v
    ? { lon: Math.round(v.longitude * 1e4) / 1e4, lat: Math.round(v.latitude * 1e4) / 1e4 }
    : null;
};
const names = (e) =>
  e?.labels?.en
    ? { en: e.labels.en.value, ar: e.labels.ar?.value ?? null, ar_reviewed: false }
    : null;

const DISAGREE_KM = 150;
/** Great-circle distance in km. */
function km(a, b) {
  const r = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * r) / 2) ** 2 +
    Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

const events = JSON.parse(readFileSync(FILE, 'utf8'));
const ev = await entities(events.map((e) => e.wikidata_qid).filter(Boolean));
const locIds = [...new Set(Object.values(ev).flatMap((e) => values(e, 'P276').map((v) => v.id)))];
const loc = locIds.length ? await entities(locIds) : {};
const today = new Date().toISOString().slice(0, 10);
const report = [];
for (const e of events) {
  // A place cited from a scholarly source (e.g. Nahavand, Encyclopaedia Iranica) replaces
  // Wikidata on purpose: never overwrite it.
  if (e.place?.source?.source_id) {
    report.push(`${e.id}: kept (cited: ${e.place.source.source_id})`);
    continue;
  }
  const item = e.wikidata_qid ? ev[e.wikidata_qid] : null;
  if (!item) {
    report.push(`${e.id}: no Wikidata item`);
    continue;
  }
  const locations = values(item, 'P276')
    .map((v) => loc[v.id])
    .filter(Boolean);
  const own = coord(item);
  let place = null;
  // The event's point and its location's point far apart: one is wrong. Leave it for review.
  const locPoint = locations.map((x) => coord(x)).find(Boolean);
  if (own && locPoint && km(own, locPoint) > DISAGREE_KM) {
    if (e.place) e.updated_at = today;
    e.place = null;
    report.push(
      `${e.id}: DISAGREE P625 ${own.lat},${own.lon} vs P276 ${locPoint.lat},${locPoint.lon} (${Math.round(km(own, locPoint))} km), left null`,
    );
    continue;
  }
  if (own) {
    // Name the point after the event's location when it has one.
    place = {
      name: names(locations[0]),
      ...own,
      source: { wikidata: e.wikidata_qid, property: 'P625' },
    };
  } else {
    const l = locations.find((x) => coord(x));
    if (l) place = { name: names(l), ...coord(l), source: { wikidata: l.id, property: 'P276' } };
  }
  if (place?.name && place.name.ar === null) place.name = { ...place.name, ar: null };
  // Region outlines come from scripts/data/build-event-regions.mjs (run it after this one).
  if (place) place = { ...place, scale: 'site', certainty: null, region: null };
  if (JSON.stringify(place) !== JSON.stringify(e.place)) e.updated_at = today;
  e.place = place;
  report.push(
    `${e.id}: ${place ? `${place.source.property} ${place.lat},${place.lon} ${place.name?.en ?? ''}` : 'none'}`,
  );
}
writeFileSync(FILE, JSON.stringify(events, null, 2) + '\n');
console.log(report.join('\n'));
