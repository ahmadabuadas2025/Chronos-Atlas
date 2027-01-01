// @ts-check
/**
 * Exact passages from the OpenITI chronicles in data/raw/openiti/ (CC BY-NC-SA 4.0, OpenITI
 * release 2025.1.9), with their printed volume and page:
 *
 *   node scripts/data/openiti-quote.mjs <book> <regex> [max]
 *   node scripts/data/openiti-quote.mjs check <book> <quote>
 *
 * <book>: tabari | kamil | bidaya. Each hit prints the locator (volume:page from the nearest
 * preceding PageVxxPyyy marker) and ~220 characters around the match, verbatim except that
 * OpenITI's own markup (page markers, milestones, # and ~~ line marks) is removed; `check`
 * confirms a quote occurs in that cleaned text. Arabic is matched by code point: write the
 * regex with the letters as they are in the text (no normalisation here).
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const BOOKS = /** @type {const} */ ({
  tabari: 'data/raw/openiti/0310Tabari.Tarikh.Shamela0009783BK1-ara1.mARkdown',
  kamil: 'data/raw/openiti/0630IbnAthirCizzDin.Kamil.JK000911-ara1.mARkdown',
  bidaya: 'data/raw/openiti/0774IbnKathir.Bidaya.Shamela0004445-ara1.completed',
});

/** The book's text without OpenITI markup, and where each printed page starts in it. */
export function load(/** @type {keyof typeof BOOKS} */ book) {
  const raw = readFileSync(BOOKS[book], 'utf8');
  const body = raw.slice(raw.indexOf('#META#Header#End#') + 17);
  /** @type {{at: number, vol: number, page: number}[]} */ const pages = [];
  let text = '';
  const rx = /PageV(\d+)P(\d+)/g;
  let lastIdx = 0;
  let m;
  const clean = (/** @type {string} */ s) =>
    s
      .replace(/ms\d+/g, '')
      .replace(/^#+ ?\|* ?|^~~/gm, '')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n+/g, ' ');
  while ((m = rx.exec(body))) {
    text += clean(body.slice(lastIdx, m.index));
    pages.push({ at: text.length, vol: Number(m[1]), page: Number(m[2]) });
    lastIdx = m.index + m[0].length;
  }
  text += clean(body.slice(lastIdx));
  return { text, pages };
}

/** The printed page a passage starting at `at` sits on: the next page marker ends the page. */
export function locate(
  /** @type {{at:number,vol:number,page:number}[]} */ pages,
  /** @type {number} */ at,
) {
  const next = pages.find((p) => p.at >= at);
  return next ? `${next.vol}:${next.page}` : 'end';
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
const [first, ...rest] = isMain ? process.argv.slice(2) : [];
if (first === 'check') {
  const [book, quote] = rest;
  const { text } = load(/** @type {any} */ (book));
  const ok = text.includes(quote);
  console.log(ok ? 'ok' : 'NOT FOUND');
  process.exit(ok ? 0 : 1);
} else if (first) {
  const [re, max = '6'] = rest;
  const { text, pages } = load(/** @type {any} */ (first));
  const rx = new RegExp(re, 'g');
  let m;
  let n = 0;
  while ((m = rx.exec(text)) && n < Number(max)) {
    const s = Math.max(0, m.index - 110);
    console.log(`[${locate(pages, m.index)}] …${text.slice(s, m.index + 110)}…`);
    n++;
  }
  if (!n) console.log('(no match)');
}
