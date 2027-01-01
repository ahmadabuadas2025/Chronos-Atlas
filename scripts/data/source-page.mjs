// @ts-check
/**
 * Source pages for event evidence: fetch once, keep the text, find exact sentences.
 *
 *   node scripts/data/source-page.mjs fetch <url> [<url> …]
 *   node scripts/data/source-page.mjs find <url> <regex>        # sentences matching, verbatim
 *   node scripts/data/source-page.mjs check <url> <quote>       # exit 1 unless the quote is in the page
 *
 * Fetching goes through scripts/data/polite-fetch.mjs (≤ 1 request a second, Retry-After, no
 * retry on 401/403: such a page is recorded as refused and never worked around). The page's
 * text (tags, scripts and styles removed, entities decoded, whitespace folded) is saved in
 * data/raw/snapshots/<sha256>.txt (gitignored: other people's text); data/cache/source-pages.json
 * records url → { sha256, title, status, retrieved_at }.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { politeGet, stats } from './polite-fetch.mjs';

const INDEX = 'data/cache/source-pages.json';
const SNAP = 'data/raw/snapshots';
/** @type {Record<string, {sha256: string|null, title: string|null, status: string, retrieved_at: string}>} */
const index = existsSync(INDEX) ? JSON.parse(readFileSync(INDEX, 'utf8')) : {};
const save = () => writeFileSync(INDEX, JSON.stringify(index, null, 1) + '\n');

const ENT = /** @type {Record<string,string>} */ ({
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
});
/** HTML to plain text: block ends become newlines, everything else folded. */
export function htmlToText(/** @type {string} */ html) {
  return html
    .replace(/<(script|style|noscript|svg|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|tr|blockquote|section|article)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m)
    .replace(/[ \t\r\f\v]+/g, ' ')
    .replace(/ *\n[\n ]*/g, '\n')
    .trim();
}

export function pageText(/** @type {string} */ url) {
  const rec = index[url];
  if (!rec?.sha256) return null;
  return readFileSync(`${SNAP}/${rec.sha256}.txt`, 'utf8');
}

async function fetchPage(/** @type {string} */ url) {
  if (index[url]) return index[url];
  const html = await politeGet(url, { json: false, onStop: save });
  const at = new Date().toISOString();
  if (html === null) {
    index[url] = { sha256: null, title: null, status: 'refused-or-missing', retrieved_at: at };
  } else {
    const text = htmlToText(String(html));
    const sha = createHash('sha256').update(text).digest('hex');
    mkdirSync(SNAP, { recursive: true });
    writeFileSync(`${SNAP}/${sha}.txt`, text);
    const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(String(html))?.[1]?.trim() ?? null;
    index[url] = {
      sha256: sha,
      title: title ? htmlToText(title) : null,
      status: 'ok',
      retrieved_at: at,
    };
  }
  save();
  return index[url];
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === 'fetch') {
  for (const url of args) {
    const r = await fetchPage(url);
    console.log(`${r.status} ${r.title ?? ''} ${url}`);
  }
  console.error(`${stats.requests} requests`);
} else if (cmd === 'find') {
  const [url, re] = args;
  const text = pageText(url);
  if (!text) throw new Error(`not fetched or refused: ${url}`);
  const rx = new RegExp(re, 'i');
  const sentences = text.split(/(?<=[.!?؟])\s+|\n/).filter((s) => rx.test(s));
  for (const s of sentences.slice(0, 12)) console.log(`- ${s.trim()}`);
  if (!sentences.length) console.log('(no match)');
} else if (cmd === 'check') {
  const [url, quote] = args;
  const text = pageText(url);
  const ok = Boolean(text && text.includes(quote));
  console.log(ok ? 'ok' : 'NOT FOUND');
  process.exit(ok ? 0 : 1);
} else {
  console.error('usage: fetch <url…> | find <url> <regex> | check <url> <quote>');
  process.exit(1);
}
