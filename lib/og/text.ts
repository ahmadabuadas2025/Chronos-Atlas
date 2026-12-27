import fs from 'node:fs/promises';
import path from 'node:path';
import * as hb from 'harfbuzzjs';

/**
 * Text for the Open Graph images as SVG outlines, shaped by HarfBuzz (correct Arabic joining,
 * marks and right-to-left order; Satori lays Arabic out left to right). Paragraphs are
 * wrapped greedily by words; a word's direction comes from its strong characters, and
 * consecutive words of the other direction stay together in their own order (enough bidi for
 * titles and names: an English polity name inside an Arabic line).
 */
export type FontKey = 'cinzel' | 'cormorant' | 'amiri' | 'reemkufi';
const FILES: Record<FontKey, string> = {
  cinzel: 'Cinzel-SemiBold.ttf',
  cormorant: 'CormorantGaramond-Medium.ttf',
  amiri: 'Amiri-Regular.ttf',
  reemkufi: 'ReemKufi-Medium.ttf',
};

interface Loaded {
  font: hb.Font;
  upem: number;
}
const fonts = new Map<FontKey, Promise<Loaded>>();
function load(key: FontKey): Promise<Loaded> {
  let p = fonts.get(key);
  if (!p) {
    p = fs.readFile(path.join(process.cwd(), 'assets', 'og-fonts', FILES[key])).then((buf) => {
      const face = new hb.Face(new hb.Blob(buf));
      return { font: new hb.Font(face), upem: face.upem };
    });
    fonts.set(key, p);
  }
  return p;
}

const RTL_LETTER = /[\u0590-\u065F\u066E-\u06EF\u06FA-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const LTR_LETTER = /[A-Za-zÀ-ɏḀ-ỿ]/;
const DIGITS = '0-9\u0660-\u0669\u06F0-\u06F9';
/** A number: digits with thousands/decimal separators between them (Latin or Arabic). */
const NUMBER = `[${DIGITS}]+(?:[.,\u066B\u066C][${DIGITS}]+)*`;
const NUMBER_G = new RegExp(NUMBER, 'g');
const NUMBER_SPLIT = new RegExp(`(${NUMBER})`);
const NUMBER_ONLY = new RegExp(`^${NUMBER}$`);
type Dir = 'ltr' | 'rtl';

interface Word {
  /** Direction in the line's flow (numbers and punctuation follow the paragraph). */
  dir: Dir;
  width: number;
  /** Glyph outlines with x from the word's left edge (visual order). */
  glyphs: { d: string; x: number; y: number }[];
}

function shapeWord(f: Loaded, text: string, dir: Dir, size: number, spacing: number): Word {
  const buf = new hb.Buffer();
  buf.addText(text);
  buf.guessSegmentProperties();
  buf.setDirection(dir === 'rtl' ? hb.Direction.RTL : hb.Direction.LTR);
  hb.shape(f.font, buf);
  const infos = buf.getGlyphInfos();
  const pos = buf.getGlyphPositions();
  const k = size / f.upem;
  let x = 0;
  const glyphs: Word['glyphs'] = [];
  for (const [i, g] of infos.entries()) {
    const p = pos[i]!;
    const d = f.font.glyphToPath(g.codepoint);
    if (d) glyphs.push({ d, x: x + p.xOffset * k, y: -p.yOffset * k });
    x += p.xAdvance * k + spacing;
  }
  return { dir, width: Math.max(0, x - spacing), glyphs };
}

export interface TextStyle {
  font: FontKey;
  size: number;
  color: string;
  lineHeight: number;
  letterSpacing?: number;
}

/**
 * A paragraph as SVG: lines start at `x` (LTR) or end at `x + width` (RTL), the first
 * baseline about one size below `y`. Returns the markup and the height used.
 */
export async function textBlock(
  text: string,
  style: TextStyle,
  box: { x: number; y: number; width: number; rtl: boolean; maxLines?: number },
): Promise<{ svg: string; height: number }> {
  const f = await load(style.font);
  const para: Dir = box.rtl ? 'rtl' : 'ltr';
  const spacing = style.letterSpacing ?? 0;
  const words = text
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      const letters = w.replace(NUMBER_G, '');
      const flow: Dir = RTL_LETTER.test(letters)
        ? 'rtl'
        : LTR_LETTER.test(letters)
          ? 'ltr'
          : para;
      if (flow === 'ltr') return { ...shapeWord(f, w, 'ltr', style.size, spacing), dir: flow };
      // Right-to-left: each number is a left-to-right island and what sits between numbers
      // flows right to left (Unicode bidi N1: an Arabic-Indic "10-11" shows 10 on the right).
      const tokens = w.split(NUMBER_SPLIT).filter(Boolean);
      if (tokens.length === 1)
        return {
          ...shapeWord(f, w, NUMBER_ONLY.test(w) ? 'ltr' : 'rtl', style.size, spacing),
          dir: flow,
        };
      const parts = tokens.map((tk) =>
        shapeWord(f, tk, NUMBER_ONLY.test(tk) ? 'ltr' : 'rtl', style.size, spacing),
      );
      const glyphs: Word['glyphs'] = [];
      let x = 0;
      for (const part of parts.reverse()) {
        for (const g of part.glyphs) glyphs.push({ ...g, x: g.x + x });
        x += part.width + spacing;
      }
      return { dir: flow, width: Math.max(0, x - spacing), glyphs };
    });
  const space = shapeWord(f, ' ', para, style.size, 0).width || style.size * 0.25;

  const lines: Word[][] = [];
  let line: Word[] = [];
  let w = 0;
  for (const word of words) {
    const next = line.length ? w + space + word.width : word.width;
    if (line.length && next > box.width) {
      lines.push(line);
      line = [word];
      w = word.width;
    } else {
      line.push(word);
      w = next;
    }
  }
  if (line.length) lines.push(line);
  const shown = box.maxLines ? lines.slice(0, box.maxLines) : lines;

  const lh = style.size * style.lineHeight;
  const k = style.size / f.upem;
  let out = '';
  shown.forEach((ln, li) => {
    const baseline = box.y + li * lh + (lh + style.size * 0.7) / 2;
    // Visual order: runs of the paragraph's direction flow from its start edge; a run of the
    // other direction keeps its own word order inside.
    const runs: Word[][] = [];
    for (const word of ln) {
      const last = runs[runs.length - 1];
      if (last && word.dir !== para && last[0]!.dir === word.dir) last.push(word);
      else runs.push([word]);
    }
    const visual = para === 'rtl' ? runs.reverse() : runs;
    const total = ln.reduce((s, wd) => s + wd.width, 0) + space * (ln.length - 1);
    let x = para === 'rtl' ? box.x + box.width - total : box.x;
    for (const run of visual) {
      for (const word of run) {
        for (const g of word.glyphs)
          out += `<path transform="translate(${(x + g.x).toFixed(2)} ${(baseline + g.y).toFixed(2)}) scale(${k.toFixed(5)} ${(-k).toFixed(5)})" d="${g.d}"/>`;
        x += word.width + space;
      }
    }
  });
  return {
    svg: `<g fill="${style.color}">${out}</g>`,
    height: shown.length * lh,
  };
}
