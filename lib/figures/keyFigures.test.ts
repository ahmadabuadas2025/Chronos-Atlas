import { describe, expect, it } from 'vitest';
import figuresJson from '@/data/figures.json';
import type { Figure } from '@/lib/data/schema';
import { honorificFor } from './honorific';
import {
  aliveAt,
  figurePolityAt,
  isMuslimRuler,
  keyFigures,
  FIRST_PROPHET_YEAR,
  firstProphetYear,
  prophetLane,
  rulerLane,
  stackLabels,
} from './keyFigures';
import sacredJson from '@/data/sacred_sequence.json';
import earlyJson from '@/data/early_cultures.json';
import { prophetStarsAt } from '@/lib/map/prophetStars';

const figures = (figuresJson as unknown as Figure[]).map((f) => ({
  ...f,
  dating_range: f.dating_range ?? null,
  traditional_places: f.traditional_places ?? [],
}));
const sacred = (
  sacredJson as {
    figure_id: string | null;
    order: number;
    basis: 'quran' | 'tradition';
    quran_refs: string[];
  }[]
).flatMap((e) => (e.figure_id ? [{ ...e, figure_id: e.figure_id }] : []));
const year = (y: number) => ({ kind: 'year' as const, year: y });
const ids = (xs: { figure: Figure }[]) => xs.map((x) => x.figure.id);

describe('key figures panel', () => {
  it('117 CE: Trajan (reigning) first, then by Wikidata coverage', () => {
    const k = keyFigures(figures, year(117));
    expect(ids(k)[0]).toBe('trajan');
    expect(k[0]!.reigning).toBe(true);
    expect(ids(k)).toEqual(['trajan', 'hadrian', 'emperor-an-of-han']);
  });

  it('filters: prophets, caliphs and kings, scholars', () => {
    expect(ids(keyFigures(figures, year(630), { filter: 'prophets' }))).toEqual(['muhammad']);
    const rulers = keyFigures(figures, year(630), { filter: 'rulers' });
    expect(rulers.every((r) => r.figure.kind === 'ruler')).toBe(true);
    expect(ids(keyFigures(figures, year(630), { filter: 'scholars' }))).toEqual(['aisha']);
  });

  it('Islamic focus: caliphs and Muslim rulers first, then everyone else', () => {
    const k = keyFigures(figures, year(640), { focus: 'islam' });
    const firstOther = k.findIndex((x) => !isMuslimRuler(x.figure));
    expect(firstOther).toBeGreaterThan(0);
    expect(k.slice(0, firstOther).every((x) => isMuslimRuler(x.figure))).toBe(true);
    expect(k.slice(firstOther).some((x) => isMuslimRuler(x.figure))).toBe(false);
    expect(ids(k)[0]).toBe('umar'); // the reigning caliph in 640
    expect(ids(k)).toContain('heraclius');
  });

  it('honorifics follow rule B: prophets only, derived from kind', () => {
    for (const f of figures) expect(honorificFor(f) !== null, f.id).toBe(f.kind === 'prophet');
  });

  it('a figure stands for the polity of the reign in force, else the nearest one', () => {
    const heraclius = figures.find((f) => f.id === 'heraclius')!;
    expect(figurePolityAt(heraclius, 620)).toBe(
      heraclius.reigns.find((r) => r.valid.start <= 620 && 620 <= r.valid.end)!.polity_id,
    );
    expect(figurePolityAt(heraclius, 580)).toBe(heraclius.reigns[0]!.polity_id);
    const khadijah = figures.find((f) => f.id === 'khadijah')!;
    expect(figurePolityAt(khadijah, 600)).toBe(khadijah.polity_ids[0] ?? null);
    expect(aliveAt(khadijah, year(700))).toBe(false);
  });
});

describe('timeline lanes', () => {
  it('prophets: historical filled, traditional ranges hollow at their midpoint', () => {
    const { items } = prophetLane(figures);
    const mu = items.find((i) => i.id === 'muhammad')!;
    expect(mu).toMatchObject({ start: 570, end: 632, attested: true, tier: 'historical' });
    const musa = items.find((i) => i.id === 'musa')!;
    expect(musa).toMatchObject({ start: -1592, end: -1201, attested: false, tier: 'traditional' });
    expect(musa.mid).toBe(Math.round((-1592 + -1201) / 2));
    // Without the sacred order, undated prophets (Adam, Nuh, Ayyub…) are never placed.
    expect(items.some((i) => i.tier === 'order')).toBe(false);
    expect(items.every((i) => i.start !== 0 && i.end !== 0 && i.mid !== 0)).toBe(true);
  });

  it('prophets: Ādam stands before the earliest band drawn, in deep time', () => {
    // Aboriginal Australian peoples: 65,000 years ago (calendar year 2026 − 65,000 − 1).
    const earliest = 2026 - 65_000 - 1;
    const y = firstProphetYear(earliest);
    expect(y).toBeLessThan(earliest);
    expect(2026 - y - 1).toBe(82_000); // a quarter further back, rounded to a thousand years
    expect(firstProphetYear(null)).toBe(FIRST_PROPHET_YEAR);
    expect(firstProphetYear(-3000)).toBe(FIRST_PROPHET_YEAR); // never after an early culture
    const { items, bands } = prophetLane(figures, sacred, earliest);
    expect(items[0]).toMatchObject({ id: 'adam', tier: 'first', start: y });
    expect(bands[0]).toMatchObject({ kind: 'first', start: y });
  });

  it('prophets: order only, evenly in their band, in Ibn Kathir order', () => {
    const { items, bands, undated } = prophetLane(figures, sacred);
    // Ādam opens the lane, before every early culture and settlement, with no date of his own.
    const adam = items.find((i) => i.id === 'adam')!;
    expect(adam).toMatchObject({
      tier: 'first',
      start: FIRST_PROPHET_YEAR,
      end: FIRST_PROPHET_YEAR,
    });
    expect(items[0]!.id).toBe('adam');
    expect(FIRST_PROPHET_YEAR).toBeLessThan(
      Math.min(...(earlyJson as { valid: { start: number } }[]).map((c) => c.valid.start)),
    );
    expect(adam.mid).toBeUndefined();
    expect(adam.band).toBeUndefined();
    // Ādam's undated stretch runs to the next prophet placed (Idrīs).
    const first = bands.find((b) => b.kind === 'first')!;
    expect(first).toMatchObject({ start: FIRST_PROPHET_YEAR, members: ['adam'] });
    expect(first.end).toBe(items.find((i) => i.id === 'idris')!.start);
    const before = bands.find((b) => b.kind === 'before-first')!;
    expect(before).toMatchObject({ start: -5000, end: -2000 });
    // Idris and Nuh, then Hud and Salih: order only, after Ādam, before Ibrahim.
    expect(before.members).toEqual(['idris', 'nuh', 'hud', 'salih']);
    const ys = before.members.map((id) => items.find((i) => i.id === id)!.start);
    expect(ys).toEqual([...ys].sort((a, z) => a - z));
    const gaps = ys.slice(1).map((y, i) => y - ys[i]!);
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeLessThanOrEqual(1);
    expect(ys.every((y) => y > before.start && y < before.end)).toBe(true);
    // Ayyub and Dhul-Kifl: after Yusuf, before Musa (Ibn Kathir puts Yunus between, but later).
    const between = bands.find((b) => b.kind === 'between')!;
    expect(between.members).toEqual(['ayyub', 'dhulkifl']);
    expect(between.start).toBe(items.find((i) => i.id === 'yusuf')!.mid);
    expect(between.end).toBe(items.find((i) => i.id === 'musa')!.mid);
    // Shith is not named in the Qur'an (basis: tradition): not placed by order.
    expect(items.some((i) => i.id === 'shith')).toBe(false);
    expect(undated).toBe(1);
  });

  it('prophet stars: inside the band, or all in the Abrahamic prophets focus', () => {
    const at = (y: number | null, focus: 'all' | 'prophets' = 'all') =>
      new Set(prophetStarsAt(figures, y, focus).map((s) => s.figureId));
    expect(at(-750)).toEqual(new Set(['yunus']));
    expect(at(-850)).toEqual(new Set(['dawud', 'sulayman', 'ilyas', 'alyasa']));
    expect(at(600)).toEqual(new Set(['muhammad']));
    expect(at(1000)).toEqual(new Set());
    // Order-only prophets (Adam, Nuh, Hud…) never show outside the focus: a year would date them.
    expect(at(-4700).has('adam')).toBe(false);
    const all = at(null, 'prophets');
    for (const id of ['adam', 'nuh', 'hud', 'salih', 'ibrahim', 'isa', 'muhammad'])
      expect(all.has(id)).toBe(true);
    for (const s of prophetStarsAt(figures, null, 'prophets'))
      expect(s.place.basis === 'quran' ? 'medium' : 'low').toBe(s.place.certainty);
  });

  it('rulers: per selected polity, Muslim rulers in Islamic focus, all otherwise', () => {
    const roman = rulerLane(figures, { polity: 'roman-empire' });
    expect(roman.map((r) => r.figureId)).toEqual(['trajan', 'hadrian']);
    const islam = rulerLane(figures, { focus: 'islam' });
    expect(islam.length).toBeGreaterThan(0);
    expect(islam.every((r) => isMuslimRuler(figures.find((f) => f.id === r.figureId)!))).toBe(true);
    expect(rulerLane(figures).length).toBeGreaterThan(islam.length);
  });

  it('labels never overlap: up to three rows, then the label is dropped (the mark stays)', () => {
    const items = Array.from({ length: 6 }, (_, i) => ({
      id: `x${i}`,
      x0: i * 10,
      x1: i * 10 + 5,
      labelWidth: 80,
    }));
    const placed = stackLabels(items, 3, 6);
    expect([...placed.values()].map((p) => p.row)).toEqual([
      0,
      1,
      2,
      expect.any(Number),
      expect.any(Number),
      expect.any(Number),
    ]);
    expect([...placed.values()].filter((p) => p.label)).toHaveLength(3);
    // The guarantee: labels in one row never overlap each other.
    for (let row = 0; row < 3; row++) {
      const labels = items
        .filter((it) => placed.get(it.id)!.row === row && placed.get(it.id)!.label)
        .map((it) => [it.x0, it.x0 + it.labelWidth] as const);
      for (let i = 1; i < labels.length; i++)
        expect(labels[i]![0]).toBeGreaterThan(labels[i - 1]![1]);
    }
  });

  it('spaced items all keep their labels on the first row', () => {
    const items = [0, 100, 200].map((x, i) => ({ id: `y${i}`, x0: x, x1: x + 10, labelWidth: 60 }));
    expect([...stackLabels(items).values()]).toEqual([
      { row: 0, label: true },
      { row: 0, label: true },
      { row: 0, label: true },
    ]);
  });
});
