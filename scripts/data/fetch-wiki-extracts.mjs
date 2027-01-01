// @ts-check
/**
 * Plain-text introductions of English Wikipedia articles, with the revision they come from:
 *
 *   node scripts/data/fetch-wiki-extracts.mjs --batch 601 1300     # the anchors' enwiki titles
 *   node scripts/data/fetch-wiki-extracts.mjs "Battle of Talas" …   # or titles
 *
 * 20 titles a request (the API's limit for extracts), through scripts/data/polite-fetch.mjs.
 * Writes data/raw/wiki/extracts.json (gitignored): title → { revid, extract }. Quotes in the
 * event records cite the article and this revision (…/w/index.php?oldid=<revid>).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { politeGet, stats } from './polite-fetch.mjs';

const OUT = 'data/raw/wiki/extracts.json';
/** @type {Record<string, {revid: number, extract: string} | null>} */
const cache = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
const save = () => {
  mkdirSync('data/raw/wiki', { recursive: true });
  writeFileSync(OUT, JSON.stringify(cache, null, 1) + '\n');
};

function titles(/** @type {string[]} */ argv) {
  if (argv[0] !== '--batch') return argv;
  const [from, to] = [Number(argv[1]), Number(argv[2])];
  const matches = JSON.parse(readFileSync('data/cache/anchor-matches.json', 'utf8'));
  const facts = JSON.parse(readFileSync('data/cache/event-facts.json', 'utf8')).items;
  return matches
    .filter((/** @type {any} */ m) => m.year >= from && m.year <= to && m.qid)
    .flatMap((/** @type {any} */ m) => (Array.isArray(m.qid) ? m.qid : [m.qid]))
    .map((/** @type {string} */ q) => facts[q]?.enwiki)
    .filter(Boolean);
}

const todo = [...new Set(titles(process.argv.slice(2)))].filter((t) => !(t in cache));
console.log(`${todo.length} articles to fetch`);
for (let i = 0; i < todo.length; i += 20) {
  const batch = todo.slice(i, i + 20);
  const params = new URLSearchParams({
    action: 'query',
    prop: 'extracts|revisions',
    exintro: '1',
    explaintext: '1',
    exlimit: '20',
    rvprop: 'ids',
    redirects: '1',
    titles: batch.join('|'),
    format: 'json',
    formatversion: '2',
  });
  const json = await politeGet(`https://en.wikipedia.org/w/api.php?${params}`, { onStop: save });
  if (!json) continue;
  /** @type {Record<string,string>} */ const renamed = {};
  for (const r of [...(json.query?.normalized ?? []), ...(json.query?.redirects ?? [])])
    renamed[r.from] = r.to;
  const byTitle = Object.fromEntries(
    (json.query?.pages ?? []).map((/** @type {any} */ p) => [p.title, p]),
  );
  for (const t of batch) {
    let cur = t;
    while (renamed[cur]) cur = renamed[cur];
    const p = byTitle[cur];
    cache[t] =
      p && !p.missing ? { revid: p.revisions?.[0]?.revid ?? null, extract: p.extract ?? '' } : null;
  }
  save();
}
console.log(
  `done: ${Object.keys(cache).length} cached, ${stats.requests} requests, ${stats.refused} refusals`,
);
