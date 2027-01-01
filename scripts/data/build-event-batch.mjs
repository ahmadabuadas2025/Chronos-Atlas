// @ts-check
/**
 * Writes one batch of century events into data/events.json:
 *
 *   node scripts/data/build-event-batch.mjs data/seed/events/0601-1300.json [--check]
 *
 * The batch file is written by hand (titles, summaries, categories, regions, importance,
 * flags) and cites its evidence as exact quotes:
 *   ["wiki", "<article title>", "<quote>"]   English Wikipedia, the revision fetched by
 *                                              scripts/data/fetch-wiki-extracts.mjs
 *   ["tabari" | "kamil" | "bidaya", "<quote>"] the OpenITI chronicles (scripts/data/openiti-quote.mjs);
 *                                              the locator is the printed volume:page
 * Every quote must occur verbatim in that text, or nothing is written (exit 1). Dates, the
 * place (the item's own P625) and the sitelink count come from data/cache/event-facts.json
 * (Wikidata). New records are agent drafts; an existing record (same id) keeps its text, dates
 * and review status and only gains the batch's metadata (anchor, topic, regions, sitelinks),
 * plus evidence when it is not religious. Religious (R) and sensitive (S) records stay drafts,
 * which the app hides until the owner approves them.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { load, locate } from './openiti-quote.mjs';

const [specPath, flag] = process.argv.slice(2);
const checkOnly = flag === '--check';
const spec = JSON.parse(readFileSync(specPath, 'utf8'));
const facts = JSON.parse(readFileSync('data/cache/event-facts.json', 'utf8'));
const intro = JSON.parse(readFileSync('data/raw/wiki/extracts.json', 'utf8'));
const full = existsSync('data/raw/wiki/full.json')
  ? JSON.parse(readFileSync('data/raw/wiki/full.json', 'utf8'))
  : {};
const events = JSON.parse(readFileSync('data/events.json', 'utf8'));
const TODAY = new Date().toISOString().slice(0, 10);

const BOOK = /** @type {const} */ ({
  tabari: { source_id: 'tabari-tarikh', edition: '0310Tabari.Tarikh.Shamela0009783BK1-ara1' },
  kamil: { source_id: 'ibn-athir-kamil', edition: '0630IbnAthirCizzDin.Kamil.JK000911-ara1' },
  bidaya: { source_id: 'ibn-kathir-bidaya', edition: '0774IbnKathir.Bidaya.Shamela0004445-ara1' },
});
/** @type {Record<string, ReturnType<typeof load>>} */
const books = {};

const errors = [];
/** @param {any} ev @param {string} id */
function evidence(ev, id) {
  const [kind, ...rest] = ev;
  if (kind === 'wiki') {
    const [title, quote] = rest;
    const page = [intro[title], full[title]].find((p) => p?.extract?.includes(quote));
    if (!page) {
      errors.push(`${id}: quote not in Wikipedia "${title}": ${quote.slice(0, 80)}`);
      return null;
    }
    return { source_id: 'wikipedia', locator: `${title}, oldid ${page.revid}`, quote };
  }
  const book = BOOK[/** @type {keyof typeof BOOK} */ (kind)];
  if (!book) {
    errors.push(`${id}: unknown evidence kind ${kind}`);
    return null;
  }
  const [quote] = rest;
  books[kind] ??= load(/** @type {any} */ (kind));
  const at = books[kind].text.indexOf(quote);
  if (at < 0) {
    errors.push(`${id}: quote not in ${kind}: ${quote.slice(0, 60)}`);
    return null;
  }
  return {
    source_id: book.source_id,
    locator: `${locate(books[kind].pages, at)} (OpenITI ${book.edition})`,
    quote,
  };
}

/** @param {number[]} w */
const whenOf = (w) =>
  w.length === 1
    ? { kind: 'point', at: { year: w[0] } }
    : { kind: 'span', start: { year: w[0] }, end: { year: w[1] } };

/** @param {any} s */
function placeOf(s) {
  if (s.place !== 'wd') return null;
  const it = facts.items[s.qid];
  if (!it?.coord) {
    errors.push(`${s.id}: place "wd" but ${s.qid} has no coordinates`);
    return null;
  }
  const loc = it.links?.P276?.[0] ? facts.linked[it.links.P276[0]] : null;
  return {
    name: loc?.en ? { en: loc.en, ar: loc.ar ?? null, ar_reviewed: false } : null,
    lon: it.coord.lon,
    lat: it.coord.lat,
    scale: 'site',
    certainty: null,
    source: { wikidata: s.qid, property: 'P625' },
    region: null,
  };
}

const byId = new Map(events.map((/** @type {any} */ e, /** @type {number} */ i) => [e.id, i]));
let added = 0;
let upgraded = 0;
for (const s of spec.events) {
  const ev = (s.ev ?? []).map((/** @type {any} */ e) => evidence(e, s.id)).filter(Boolean);
  const sitelinks = facts.items[s.qid]?.sitelinks ?? null;
  const meta = {
    type: 'event',
    topic: s.topic,
    regions: s.regions,
    sitelinks,
    anchor: Boolean(s.anchor),
    sensitive: Boolean(s.sensitive),
  };
  if (byId.has(s.id)) {
    const e = events[/** @type {number} */ (byId.get(s.id))];
    Object.assign(e, meta, {
      sitelinks: facts.items[s.qid ?? e.wikidata_qid]?.sitelinks ?? e.sitelinks ?? null,
    });
    if (!e.wikidata_qid && s.qid) e.wikidata_qid = s.qid;
    if (!e.religious && ev.length) {
      e.evidence = ev;
      e.source_ids = [
        ...new Set([...e.source_ids, ...ev.map((/** @type {any} */ x) => x.source_id)]),
      ];
    }
    upgraded++;
    continue;
  }
  if (!ev.length) errors.push(`${s.id}: no evidence`);
  const start = s.when[0];
  const dated = ev.some(
    (/** @type {any} */ x) =>
      x.quote.includes(String(Math.abs(start))) ||
      s.when.some((/** @type {number} */ y) => x.quote.includes(String(y))),
  );
  if (!dated && !s.date_note)
    errors.push(`${s.id}: no quote gives the year ${start} (add date_note)`);
  events.push({
    id: s.id,
    title: { en: s.title[0], ar: s.title[1], ar_reviewed: false },
    when: whenOf(s.when),
    category: s.category,
    ...meta,
    tier: null,
    score: null,
    evidence: ev,
    document_ids: [],
    tags: s.tags ?? [],
    importance: s.importance,
    religious: Boolean(s.religious),
    quran_refs: [],
    polity_ids: s.polity_ids ?? [],
    figure_ids: s.figure_ids ?? [],
    place: placeOf(s),
    color: null,
    wikidata_qid: s.qid ?? null,
    summary: { en: s.summary[0], ar: s.summary[1], ar_reviewed: false },
    body: null,
    created_by: 'agent',
    agent_model: 'claude-opus-5-5',
    verified_by: null,
    review_status: 'draft',
    updated_at: TODAY,
    certainty: s.certainty ?? 'medium',
    source_ids: ['wikidata', ...new Set(ev.map((/** @type {any} */ x) => x.source_id))],
  });
  byId.set(s.id, events.length - 1);
  added++;
}

if (errors.length) {
  console.error(errors.join('\n'));
  console.error(`${errors.length} problems: nothing written`);
  process.exit(1);
}
if (!checkOnly) writeFileSync('data/events.json', JSON.stringify(events, null, 2) + '\n');
console.log(
  `${checkOnly ? 'checked' : 'written'}: ${added} new, ${upgraded} upgraded (${events.length} events)`,
);
