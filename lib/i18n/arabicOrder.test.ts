import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { codePoints, looksReversed } from './arabicOrder';

const ROOT = join(__dirname, '..', '..');
const fromCodes = (codes: string) =>
  String.fromCodePoint(...codes.split(' ').map((c) => parseInt(c.slice(2), 16)));
const KITOS = 'U+062D U+0631 U+0628 U+0020 U+0643 U+064A U+062A U+0648 U+0633';
const reverse = (s: string) => [...s].reverse().join('');

/** Every Arabic string in data/*.json and messages/ar.json, with where it is. */
function arabicStrings(): [string, string][] {
  const out: [string, string][] = [];
  const walk = (v: unknown, at: string) => {
    if (typeof v === 'string') {
      if (/[؀-ۿ]/.test(v)) out.push([at, v]);
    } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${at}[${i}]`));
    else if (v && typeof v === 'object')
      for (const [k, x] of Object.entries(v)) walk(x, `${at}.${k}`);
  };
  for (const f of readdirSync(join(ROOT, 'data')).filter((f) => f.endsWith('.json')))
    walk(JSON.parse(readFileSync(join(ROOT, 'data', f), 'utf8')), f);
  walk(JSON.parse(readFileSync(join(ROOT, 'messages', 'ar.json'), 'utf8')), 'ar.json');
  return out;
}

describe('Arabic is stored in logical order', () => {
  it('the Kitos War: first code point U+062D, the whole string as the owner gave it', () => {
    const events = JSON.parse(readFileSync(join(ROOT, 'data', 'events.json'), 'utf8')) as {
      id: string;
      title: { ar: string };
    }[];
    const ar = events.find((e) => e.id === 'kitos-war')!.title.ar;
    expect(ar.codePointAt(0)).toBe(0x062d);
    expect(codePoints(ar)).toBe(KITOS);
  });

  it('the heuristic catches reversed text and passes logical text', () => {
    expect(looksReversed(fromCodes(KITOS))).toBe(false);
    // "peace be upon him" (U+0639 …) reversed starts with U+0645 and ends words in lam-alef.
    const as = fromCodes(
      'U+0639 U+0644 U+064A U+0647 U+0020 U+0627 U+0644 U+0633 U+0644 U+0627 U+0645',
    );
    expect(looksReversed(as)).toBe(false);
    // A word ending in taa marbuta reversed starts with it.
    const year = fromCodes('U+0633 U+0646 U+0629');
    expect(looksReversed(year)).toBe(false);
    expect(looksReversed(reverse(year))).toBe(true);
  });

  it('no Arabic string in data/ or messages/ar.json reads backwards', () => {
    const strings = arabicStrings();
    expect(strings.length).toBeGreaterThan(500);
    const bad = strings
      .filter(([, s]) => looksReversed(s))
      .map(([at, s]) => `${at}: ${codePoints(s)}`);
    expect(bad).toEqual([]);
  });
});
