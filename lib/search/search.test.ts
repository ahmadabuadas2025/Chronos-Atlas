import { describe, expect, it } from 'vitest';
import figures from '../../data/figures.json';
import places from './places.generated.json';
import { buildSearchIndex, search, type SearchPlace } from './index';
import { normalizeArabic, normalizeText, skeleton } from './normalize';

const cps = (s: string) => [...s].map((c) => c.codePointAt(0)!.toString(16));

describe('normalizeArabic', () => {
  it('folds the alef forms (أ إ آ ٱ) to bare alef', () => {
    for (const a of ['أحمد', 'إحمد', 'آحمد', 'ٱحمد']) expect(normalizeArabic(a)).toBe('احمد');
  });
  it('folds ta marbuta to ha and alef maqsura to ya', () => {
    expect(normalizeArabic('مكة')).toBe(normalizeArabic('مكه'));
    expect(normalizeArabic('موسى')).toBe('موسي');
    expect(cps(normalizeArabic('مكة')).at(-1)).toBe('647');
  });
  it('strips diacritics, superscript alef and tatweel', () => {
    expect(normalizeArabic('مُحَمَّدٌ')).toBe('محمد');
    expect(normalizeArabic('محـــمد')).toBe('محمد');
    expect(normalizeArabic('رحمٰن')).toBe('رحمن');
  });
  it('turns Arabic-Indic digits into ASCII digits', () => {
    expect(normalizeArabic('٦٣٢')).toBe('632');
    expect(normalizeArabic('۱۴۰۰')).toBe('1400');
  });
});

describe('normalizeText and skeleton', () => {
  it('drops accents and transliteration marks', () => {
    expect(normalizeText('Baġdād')).toBe('bagdad');
    expect(normalizeText('Muʿāwiya')).toBe(normalizeText("Mu'awiya"));
    expect(normalizeText('Córdoba')).toBe('cordoba');
  });
  it('gives the same skeleton to a transliteration and the Arabic name', () => {
    expect(skeleton('al-Qahira')).toBe(skeleton('القاهرة'));
    expect(skeleton('Baghdad')).toBe(skeleton('بغداد'));
    expect(skeleton('Madina')).toBe(skeleton('المدينة'));
    expect(skeleton('Qurtuba')).toBe(skeleton('قرطبة'));
    expect(skeleton('al Qayrawan')).toBe(skeleton('القيروان'));
  });
});

describe('search', () => {
  const figs = figures.map((f) => ({
    id: f.id,
    en: f.name.en,
    ar: f.name.ar,
    sitelinks: f.sitelinks?.count ?? 0,
  }));
  const index = buildSearchIndex(figs, places as SearchPlace[]);
  const first = (q: string) => search(index, q)[0];
  const ids = (q: string) => search(index, q).map((h) => (h.kind === 'figure' ? h.id : h.key));

  it('indexes the 200 priority places and every figure', () => {
    expect(places).toHaveLength(200);
    expect(index.entries).toHaveLength(200 + figures.length);
  });

  it('finds Arabic names whatever the hamza, ta marbuta or alef maqsura', () => {
    expect(first('ابراهيم')).toMatchObject({ kind: 'figure', id: 'ibrahim' });
    expect(first('عيسي')).toMatchObject({ id: 'isa' });
    expect(first('القاهره')).toMatchObject({ kind: 'place', key: 'wikidata:Q85' });
    expect(first('قُرْطُبَة')).toMatchObject({ key: 'wikidata:Q5818' });
    expect(ids('اسماعيل')).toContain('ismail');
  });

  it('finds an Arabic name from a Latin transliteration, and the reverse', () => {
    expect(ids('al-Qahira')).toContain('wikidata:Q85');
    expect(ids('Qurtuba')).toContain('wikidata:Q5818');
    expect(ids('Hirqal')).toContain('heraclius');
    expect(ids('بغداد')).toEqual(expect.arrayContaining(['wikidata:Q1530']));
    expect(ids('هادريان')[0]).toBe('hadrian');
  });

  it('finds ancient places by their modern name in either script', () => {
    expect(ids('Mainz')).toContain('pl-109169');
    expect(ids('الاسكندرية')).toContain('pl-727070');
  });

  it('ranks an exact name before partial and skeleton matches', () => {
    const hits = search(index, 'Trajan');
    expect(hits[0]).toMatchObject({ id: 'trajan', score: 0 });
    expect(search(index, 'Umar')[0]).toMatchObject({ id: 'umar' });
  });

  it('leaves out disabled datasets and returns nothing for an empty query', () => {
    const noPl = buildSearchIndex([], places as SearchPlace[], new Set(['pleiades']));
    expect(search(noPl, 'Mainz')).toEqual([]);
    expect(search(index, '  ')).toEqual([]);
  });
});
