/**
 * Catches Arabic stored in reverse (visual) order, e.g. text copied from a terminal that
 * draws right-to-left text left-to-right. Arabic is stored in logical order: the first code
 * point is the first letter read (U+062D for the Kitos War, not U+0633).
 *
 * A heuristic over whole words, written with code points only (no Arabic in code):
 * - a word never starts with taa marbuta (U+0629) or alef maksura (U+0649), and never
 *   starts with a tatweel (U+0640);
 * - the article (alef U+0627 + lam U+0644) starts words; reversed, it ends them as lam-alef.
 *   A string with several words ending in lam-alef and none starting with the article reads
 *   backwards.
 */
// Code points only: this file holds no Arabic characters.
const cp = (n: number) => String.fromCodePoint(n);
const ARABIC_WORD = new RegExp(
  `[${cp(0x0621)}-${cp(0x064a)}${cp(0x0640)}${cp(0x064b)}-${cp(0x065f)}${cp(0x0670)}]+`,
  'g',
);
const NEVER_FIRST = new Set([0x0629, 0x0649, 0x0640]);
const ARTICLE = cp(0x0627) + cp(0x0644);
const ARTICLE_REVERSED = cp(0x0644) + cp(0x0627);

export function looksReversed(s: string): boolean {
  const words = s.match(ARABIC_WORD) ?? [];
  // (A lone tatweel is punctuation in some Wikidata labels, e.g. a dash between years.)
  if (words.some((w) => w.length > 1 && NEVER_FIRST.has(w.codePointAt(0)!))) return true;
  const starts = words.filter((w) => w.length > 3 && w.startsWith(ARTICLE)).length;
  const ends = words.filter((w) => w.length > 3 && w.endsWith(ARTICLE_REVERSED)).length;
  return starts === 0 && ends >= 2;
}

/** Code points as "U+062D U+0631 …", for messages and tests (never trust a terminal). */
export const codePoints = (s: string) =>
  [...s].map((c) => `U+${c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`).join(' ');
