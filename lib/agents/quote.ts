/**
 * Quote matching for agent evidence: deterministic, no model involved. A quote counts as found
 * in a source text when the two agree after folding case, diacritics (Latin and Arabic marks,
 * tatweel), typographic quotes and dashes, and runs of whitespace. Used by the agents' source
 * tools (before a claim is accepted) and by the quote-check CI job (scripts/agents/checks.ts).
 */

const SINGLE_QUOTES = /[‘’‚‛′ʻʼʽʾʿ`´]/g;
const DOUBLE_QUOTES = /[“”„‟″«»]/g;
const DASHES = /[‐-―−]/g;
const MARKS = /\p{M}/gu;
const TATWEEL = String.fromCharCode(0x0640);

/** One code point, folded (may become '' or several characters). */
function foldChar(ch: string): string {
  if (ch === TATWEEL) return '';
  if (/\s/u.test(ch)) return ' ';
  return ch
    .toLowerCase()
    .normalize('NFKD')
    .replace(MARKS, '')
    .replace(SINGLE_QUOTES, "'")
    .replace(DOUBLE_QUOTES, '"')
    .replace(DASHES, '-');
}

/**
 * The folded text and, for each folded character, the index in the original string of the
 * code point it came from (so a match can be cut out of the original text).
 */
export function foldWithMap(text: string): { folded: string; map: number[] } {
  const out: string[] = [];
  const map: number[] = [];
  let i = 0;
  let lastSpace = true; // drops leading whitespace
  for (const ch of text) {
    for (const c of foldChar(ch)) {
      if (c === ' ') {
        if (lastSpace) continue;
        lastSpace = true;
      } else lastSpace = false;
      out.push(c);
      map.push(i);
    }
    i += ch.length;
  }
  if (out[out.length - 1] === ' ') {
    out.pop();
    map.pop();
  }
  return { folded: out.join(''), map };
}

export const normalizeForQuote = (s: string) => foldWithMap(s).folded;

/** Shortest quote accepted: shorter strings match too easily by chance. */
export const MIN_QUOTE = 12;
/** Longest quote accepted (a quote, not a copy of the page). */
export const MAX_QUOTE = 600;

/** Where the quote occurs in the original text (code unit offsets), or null. */
export function findQuote(text: string, quote: string): { start: number; end: number } | null {
  const q = normalizeForQuote(quote);
  if (q.length < MIN_QUOTE) return null;
  const { folded, map } = foldWithMap(text);
  const k = folded.indexOf(q);
  if (k < 0) return null;
  const first = map[k] ?? 0;
  const last = map[k + q.length - 1] ?? first;
  const cp = text.codePointAt(last) ?? 0;
  return { start: first, end: last + (cp > 0xffff ? 2 : 1) };
}

export const quoteIn = (text: string, quote: string) => findQuote(text, quote) !== null;

/**
 * The stretch of the original text around a match: what an evidence record keeps instead of
 * the whole page (copyright: the full snapshot stays in data/raw/snapshots/, out of git).
 * Always a raw substring, so the quote is found in it again by the same rule.
 */
export function excerptAround(
  text: string,
  range: { start: number; end: number },
  radius = 400,
): string {
  let a = Math.max(0, range.start - radius);
  let b = Math.min(text.length, range.end + radius);
  // Widen to whole words, without crossing the match.
  const at = (i: number) => text[i] ?? '';
  while (a > 0 && !/\s/.test(at(a - 1))) a--;
  while (b < text.length && !/\s/.test(at(b))) b++;
  // Never split a surrogate pair.
  if (a > 0 && /[\uDC00-\uDFFF]/.test(at(a))) a--;
  if (b < text.length && /[\uDC00-\uDFFF]/.test(at(b))) b++;
  return text.slice(a, b);
}

/** The line of `text` that contains the quote (for line-structured sources such as Wikidata). */
export function lineWithQuote(text: string, quote: string): string | null {
  const m = findQuote(text, quote);
  if (!m) return null;
  const a = text.lastIndexOf('\n', m.start - 1) + 1;
  const e = text.indexOf('\n', m.end);
  return text.slice(a, e < 0 ? text.length : e);
}
