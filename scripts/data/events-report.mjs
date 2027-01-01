// @ts-check
/**
 * The per-batch report of the century events (Markdown on stdout):
 *
 *   node scripts/data/events-report.mjs <first century> <last century> [batch file]
 *
 * Per century: events (and how many are published: religious and sensitive drafts are
 * hidden until approved), the share backed by an Islamic-tradition source and by a Western
 * one (sources.json `tradition`), regions and topics. With the batch file: the anchors whose
 * date differs from the seed list or is not in a quote (`date_note`).
 */
import { readFileSync } from 'node:fs';

const [from, to, batch] = process.argv.slice(2);
const events = JSON.parse(readFileSync('data/events.json', 'utf8'));
const sources = JSON.parse(readFileSync('data/sources.json', 'utf8'));
const trad = new Map(sources.map((/** @type {any} */ s) => [s.id, s.tradition ?? null]));
const centuryOf = (/** @type {number} */ y) => (y > 0 ? Math.ceil(y / 100) : -Math.ceil(-y / 100));
const start = (/** @type {any} */ e) => (e.when.kind === 'point' ? e.when.at : e.when.start).year;
const pct = (/** @type {number} */ n, /** @type {number} */ d) =>
  d ? `${Math.round((100 * n) / d)}%` : '–';
const tally = (/** @type {string[]} */ xs) =>
  Object.entries(
    xs.reduce((/** @type {Record<string, number>} */ m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {}),
  )
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `${k} ${n}`)
    .join(', ');

console.log(
  '| Century | Events | Published | Anchors | Islamic source | Western source | Regions | Topics |',
);
console.log('| --- | --- | --- | --- | --- | --- | --- | --- |');
let total = 0;
for (let c = Number(from); c <= Number(to); c++) {
  if (c === 0) continue;
  const list = events.filter(
    (/** @type {any} */ e) =>
      e.tier !== null && start(e) !== undefined && centuryOf(start(e)) === c,
  );
  if (!list.length) continue;
  total += list.length;
  const traditions = (/** @type {any} */ e) =>
    new Set(
      [...e.source_ids, ...(e.evidence ?? []).map((/** @type {any} */ x) => x.source_id)].map((id) =>
        trad.get(id),
      ),
    );
  const published = list.filter(
    (/** @type {any} */ e) => !(e.religious || e.sensitive) || e.review_status === 'approved',
  );
  console.log(
    `| ${c} | ${list.length} | ${published.length} | ${list.filter((/** @type {any} */ e) => e.anchor).length} | ` +
      `${pct(list.filter((/** @type {any} */ e) => traditions(e).has('islamic')).length, list.length)} | ` +
      `${pct(list.filter((/** @type {any} */ e) => traditions(e).has('western')).length, list.length)} | ` +
      `${tally(list.flatMap((/** @type {any} */ e) => e.regions))} | ${tally(list.map((/** @type {any} */ e) => e.topic ?? 'none'))} |`,
  );
}
console.log(`\n${total} ranked events in centuries ${from}–${to}.`);
if (batch) {
  const spec = JSON.parse(readFileSync(batch, 'utf8'));
  const notes = spec.events.filter((/** @type {any} */ s) => s.date_note);
  if (notes.length) {
    console.log('\nAnchors whose date is not in a quote or differs from the seed list:\n');
    for (const s of notes) console.log(`- ${s.id}: ${s.date_note}`);
  }
}
