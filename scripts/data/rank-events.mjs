// @ts-check
/**
 * Ranks the events of some centuries and sets their tier:
 *
 *   node scripts/data/rank-events.mjs <first century> <last century>    # e.g. 7 13
 *
 * Centuries as in lib/events/century.ts: 1 = 1–100 CE, -1 = 100–1 BCE (no year 0); an event
 * belongs to the century of its start. The score (0–100) is a vote of what the records hold:
 *   40 × Wikipedia coverage (log of the Wikidata sitelinks, scaled to the century's largest)
 *   30 × importance / 5 (set by hand per record)
 *   15 if it is one of the owner's seed anchors
 *    5 for an Islamic chronicle among its evidence (al-Ṭabarī, Ibn al-Athīr, Ibn Kathīr)
 *    5 for a modern reference among its evidence (Wikipedia, Britannica, Iranica, UNESCO, …)
 *    5 if it has a place
 * Tier 1 = the century's top 10, tier 2 = the next 20, tier 3 = the rest. Ties: the earlier
 * event first, then the id. Britannica and Pantheon are not part of the vote yet (Britannica
 * refuses automated requests; Pantheon is not imported).
 */
import { readFileSync, writeFileSync } from 'node:fs';

const [from, to] = process.argv.slice(2).map(Number);
if (!Number.isInteger(from) || !Number.isInteger(to)) {
  console.error('usage: rank-events.mjs <first century> <last century>');
  process.exit(1);
}
const CHRONICLES = new Set(['tabari-tarikh', 'ibn-athir-kamil', 'ibn-kathir-bidaya']);
const centuryOf = (/** @type {number} */ y) => (y > 0 ? Math.ceil(y / 100) : -Math.ceil(-y / 100));
const startYear = (/** @type {any} */ w) => (w.kind === 'point' ? w.at : w.start).year;

const events = JSON.parse(readFileSync('data/events.json', 'utf8'));
/** @type {Map<number, any[]>} */
const byCentury = new Map();
for (const e of events) {
  const y = startYear(e.when);
  if (y === undefined) continue;
  const c = centuryOf(y);
  if (c < from || c > to || c === 0) continue;
  if (!byCentury.has(c)) byCentury.set(c, []);
  byCentury.get(c)?.push(e);
}

for (const [c, list] of [...byCentury].sort((a, b) => a[0] - b[0])) {
  const maxLinks = Math.max(1, ...list.map((e) => e.sitelinks ?? 0));
  for (const e of list) {
    const ev = e.evidence ?? [];
    const links = Math.log1p(e.sitelinks ?? 0) / Math.log1p(maxLinks);
    const score =
      40 * links +
      30 * (e.importance / 5) +
      (e.anchor ? 15 : 0) +
      (ev.some((/** @type {any} */ x) => CHRONICLES.has(x.source_id)) ? 5 : 0) +
      (ev.some((/** @type {any} */ x) => !CHRONICLES.has(x.source_id)) ? 5 : 0) +
      (e.place ? 5 : 0);
    e.score = Math.round(score * 10) / 10;
  }
  list.sort(
    (a, b) =>
      b.score - a.score || startYear(a.when) - startYear(b.when) || a.id.localeCompare(b.id),
  );
  list.forEach((e, i) => (e.tier = i < 10 ? 1 : i < 30 ? 2 : 3));
  console.log(
    `century ${c}: ${list.length} events, tier 1: ${list
      .slice(0, 10)
      .map((e) => e.id)
      .join(', ')}`,
  );
}
writeFileSync('data/events.json', JSON.stringify(events, null, 2) + '\n');
