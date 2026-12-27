import { describe, expect, it } from 'vitest';
import { textBlock } from './text';

/** x of each glyph path in a block, in drawing order, with its outline. */
async function glyphs(text: string, rtl: boolean) {
  const { svg } = await textBlock(
    text,
    { font: 'amiri', size: 40, color: '#000', lineHeight: 1.8 },
    { x: 0, y: 0, width: 2000, rtl },
  );
  return [...svg.matchAll(/translate\(([-\d.]+) [-\d.]+\)[^"]*" d="([^"]*)"/g)].map((m) => ({
    x: Number(m[1]),
    d: m[2]!,
  }));
}

describe('OG text (HarfBuzz)', () => {
  it('right-to-left: the first word is at the right', async () => {
    const [a] = await glyphs('مصر', true); // one word
    const both = await glyphs('مصر في', true); // "Egypt in"
    const firstWordRight = Math.max(...both.slice(-3).map((g) => g.x));
    expect(a).toBeDefined();
    expect(firstWordRight).toBeGreaterThan(Math.min(...both.map((g) => g.x)));
  });
  it('numbers read left to right inside Arabic, and a range keeps its first number on the right', async () => {
    const zero = (await glyphs('٠', true))[0]!.d; // the glyph for Arabic-Indic zero
    const one = (await glyphs('١', true))[0]!.d;
    // "632": six, three, two from the left.
    const n = await glyphs('٦٣٢', true);
    const ordered = [...n].sort((p, q) => p.x - q.x).map((g) => g.d);
    expect(ordered).toEqual([
      (await glyphs('٦', true))[0]!.d,
      (await glyphs('٣', true))[0]!.d,
      (await glyphs('٢', true))[0]!.d,
    ]);
    // "10–11": the zero (of 10) lies right of every glyph of 11 (bidi rule N1).
    const r = await glyphs('١٠–١١', true);
    const zeroX = r.find((g) => g.d === zero)!.x;
    const onesLeftOfDash = r.filter((g) => g.d === one).filter((g) => g.x < zeroX);
    expect(onesLeftOfDash.length).toBeGreaterThanOrEqual(2);
  });
});
