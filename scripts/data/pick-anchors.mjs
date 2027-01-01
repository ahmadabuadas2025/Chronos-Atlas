// @ts-check
/**
 * Sorts the seed anchors into clear and unclear Wikidata matches, from the cache written by
 * scripts/data/match-anchors.mjs (no network):
 *
 *   node scripts/data/pick-anchors.mjs            # writes data/cache/anchor-matches.json
 *                                                 # and prints the unclear ones as Markdown
 *
 * A match is clear only when exactly one of the top 3 candidates has a date (P585 point in
 * time, P580/P582 start/end, P571/P576 inception/dissolved) near the anchor's year. Anything
 * else (no candidate dated near it, several, or no candidates) is unclear and goes to the
 * owner with its top 3 candidates: never guessed. Owner picks go in data/cache/anchor-picks.json
 * ({ "<year>|<title>": "Q…" | null }) and win over the rule.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { queryOf, simplify } from './anchor-query.mjs';

const CSV = 'data/raw/events_seed_anchors.csv';
const CACHE = 'data/cache/wikidata-anchors.json';
const PICKS = 'data/cache/anchor-picks.json';
const OUT = 'data/cache/anchor-matches.json';
const REJECTS = 'data/cache/anchor-rejects.json';
/** Automatic matches rejected on review: those anchors go to the owner. */
const rejects = existsSync(REJECTS) ? JSON.parse(readFileSync(REJECTS, 'utf8')) : {};

const cache = JSON.parse(readFileSync(CACHE, 'utf8'));
/** Picks: a QID, a list of QIDs (a row naming two events), or null (no Wikidata item). */
/** @type {Record<string, string|string[]|null>} */
const picks = existsSync(PICKS) ? JSON.parse(readFileSync(PICKS, 'utf8')) : {};
delete picks._note;

/** How far a Wikidata date may be from the seed year: the seed gives round years early on. */
const tolerance = (/** @type {number} */ year) =>
  year < -1000 ? 300 : year < 0 ? 100 : year < 1000 ? 30 : year < 1500 ? 15 : 5;

/** Names compared loosely: case, accents and punctuation ignored. */
const norm = (/** @type {string|null} */ s) =>
  (s ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

const STOP = new Set([
  'of',
  'the',
  'in',
  'and',
  'a',
  'an',
  'to',
  'on',
  'at',
  'by',
  'al',
  'el',
  'de',
]);
/** Content words, cut to 6 letters so "assassinated" and "assassination" meet. */
const words = (/** @type {string|null} */ s) =>
  norm(s)
    .split(' ')
    .filter((w) => w && !STOP.has(w))
    .map((w) => w.slice(0, 6));
/**
 * Share of the candidate's name words found in the anchor's title: a date nearby is not
 * enough ("World War I begins" is not "Battle of Vimy Ridge", 1917).
 */
const overlap = (/** @type {string|null} */ label, /** @type {string} */ title) => {
  const l = words(label);
  const t = new Set(words(title));
  return l.length ? l.filter((w) => t.has(w)).length / l.length : 0;
};
const DISAMBIGUATION = 'Q4167410';

const [, ...lines] = readFileSync(CSV, 'utf8').trim().split(/\r?\n/);
const anchors = lines.flatMap((line) => {
  const m = /^(-?\d+),(.*),([^,]*),([^,]*)$/.exec(line);
  if (!m) throw new Error(`bad CSV line: ${line}`);
  const [, year, title, region, flags] = m;
  return title
    .replace(/^"|"$/g, '')
    .split(';')
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => ({ year: Number(year), title: t, region, flags }));
});

const out = [];
for (const a of anchors) {
  const key = `${a.year}|${queryOf(a.title)}`;
  // Label search first; when it found nothing, the full-text search's results.
  // Label search first; then the shortened title's label search; then the full-text search.
  const found =
    [cache.searches[key], cache.simple?.[key], cache.fulltext?.[key]].find((r) => r?.length) ??
    cache.searches[key];
  const top = (found ?? []).slice(0, 3).map(([qid, l, d]) => {
    const e = cache.entities[qid] ?? {};
    const label = l ?? e.en ?? null;
    const description = d ?? e.description ?? null;
    const years = Object.values(e.dates ?? {}).flat();
    const named =
      !(e.instance ?? []).includes(DISAMBIGUATION) &&
      !/disambiguation page|^Wikimedia /i.test(description ?? '') &&
      rejects[`${a.year}|${a.title}`]?.qid !== qid &&
      overlap(label, a.title) >= 0.5;
    const near = named && years.some((y) => Math.abs(y - a.year) <= tolerance(a.year));
    return { qid, label, description, sitelinks: e.sitelinks ?? null, years, near };
  });
  const pickKey = `${a.year}|${a.title}`;
  let status;
  let qid = null;
  if (pickKey in picks) {
    qid = picks[pickKey];
    status = qid && qid.length ? 'picked' : 'no-match';
  } else if (found === undefined) {
    status = 'not-searched';
  } else {
    const near = top.filter((c) => c.near);
    // Several dated near it: clear only when exactly one of them is named exactly as asked.
    const names = new Set([norm(queryOf(a.title)), norm(simplify(a.title))]);
    const exact = near.filter((c) => names.has(norm(c.label)));
    if (near.length === 1) {
      status = 'clear';
      qid = near[0].qid;
    } else if (near.length > 1 && exact.length === 1) {
      status = 'clear';
      qid = exact[0].qid;
    } else status = 'unclear';
  }
  out.push({ ...a, key: pickKey, status, qid, candidates: top });
}
writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');

const count = (/** @type {string} */ s) => out.filter((x) => x.status === s).length;
console.error(
  `${out.length} anchors: ${count('clear')} clear, ${count('picked')} picked, ` +
    `${count('no-match')} no match, ${count('unclear')} unclear, ${count('not-searched')} not searched`,
);

// Markdown for docs/data-gaps.md: one bullet per unclear anchor, by century, with its top 3
// candidates (QID, label, description, sitelinks, dates); then the anchors with no candidate.
const fmtYear = (/** @type {number} */ y) => (y < 0 ? `${-y} BCE` : `${y} CE`);
const clean = (/** @type {string|null} */ s) => (s ?? '—').replace(/\s+/g, ' ').trim();
const century = (/** @type {number} */ y) => (y > 0 ? Math.ceil(y / 100) : -Math.ceil(-y / 100));
const centuryName = (/** @type {number} */ c) => {
  const n = Math.abs(c);
  const suf =
    n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th');
  return `${n}${suf} century ${c < 0 ? 'BCE' : 'CE'}`;
};
const unclear = out.filter((o) => o.status === 'unclear' && o.candidates.length);
const none = out.filter((o) => o.status === 'unclear' && !o.candidates.length);
const flagText = (/** @type {{flags: string}} */ x) => (x.flags ? ` [${x.flags}]` : '');
let last = null;
console.log(`### With candidates (${unclear.length})\n`);
for (const x of unclear) {
  const c = century(x.year);
  if (c !== last) console.log(`\n#### ${centuryName(c)}\n`);
  last = c;
  const why = rejects[x.key] ? ` Automatic match rejected: ${rejects[x.key].reason}.` : '';
  console.log(
    `- **${fmtYear(x.year)} · ${clean(x.title)}** (${clean(x.region)})${flagText(x)}.${why}`,
  );
  x.candidates.forEach((k, i) =>
    console.log(
      `  ${i + 1}. [${k.qid}](https://www.wikidata.org/wiki/${k.qid}) ${clean(k.label)}: ${clean(k.description)} · ${k.sitelinks ?? '?'} sitelinks · ${k.years.length ? [...new Set(k.years)].map(fmtYear).join(', ') : 'no dates'}`,
    ),
  );
}
console.log(`\n### No Wikidata candidate found (${none.length})\n`);
last = null;
for (const x of none) {
  const c = century(x.year);
  if (c !== last) console.log(`\n#### ${centuryName(c)}\n`);
  last = c;
  console.log(`- ${fmtYear(x.year)} · ${clean(x.title)} (${clean(x.region)})${flagText(x)}`);
}
