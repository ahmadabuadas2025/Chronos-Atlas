import { describe, expect, it } from 'vitest';
import figuresJson from '@/data/figures.json';
import type { Figure } from '@/lib/data/schema';
import { honorificFor } from './honorific';
import {
  aliveAt,
  figurePolityAt,
  isMuslimRuler,
  keyFigures,
  prophetLane,
  rulerLane,
  stackLabels,
} from './keyFigures';

const figures = figuresJson as unknown as Figure[];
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
  it('prophets: only dated ones are placed; only dating = traditional is hollow', () => {
    const { items, undated } = prophetLane(figures);
    expect(items.map((i) => i.id)).toEqual(['muhammad']);
    // Muhammad ﷺ: historical dating (death 632 attested, birth c. 570) → filled.
    expect(items[0]).toMatchObject({ start: 570, end: 632, attested: true });
    const traditional = {
      ...figures.find((f) => f.id === 'muhammad')!,
      id: 'x',
      dating: 'traditional' as const,
    };
    expect(prophetLane([traditional]).items[0]!.attested).toBe(false);
    // Every prophet but Muhammad (25: Adam, Shith, Idris, Nuh, … Isa) is undated, never placed.
    expect(undated).toBe(25);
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
