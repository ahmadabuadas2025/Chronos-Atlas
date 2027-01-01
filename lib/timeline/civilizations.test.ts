import { describe, expect, it } from 'vitest';
import overview from '@/data/civilizations_overview.json';
import early from '@/data/early_cultures.json';
import figures from '@/data/figures.json';
import { tables } from '@/lib/data/schema';
import { civilizationRows, highlightedBands } from './civilizations';
import { civilizationContents } from '@/lib/chronicle/civilization';
import type { ChronicleBundle, CivilizationRef } from '@/lib/chronicle/select';
import { CONTINENT_COLORS } from '@/lib/design/tokens';
import { PRESENT_YEAR } from '@/lib/time/types';
import { firstProphetYear } from '@/lib/figures/keyFigures';

const ov = tables.civilizations_overview.parse(overview);
const ec = tables.early_cultures.parse(early);
const rows = civilizationRows(ov, ec);

describe('civilizations overview lane', () => {
  it('puts every record on its continent row in the continent colour, oldest first', () => {
    const all = Object.values(rows).flat();
    expect(all.length).toBe(ov.length + ec.filter((c) => c.kind !== 'settlement').length);
    for (const [c, bands] of Object.entries(rows)) {
      for (const b of bands)
        expect(b.color).toBe(CONTINENT_COLORS[c as keyof typeof CONTINENT_COLORS]);
      expect(bands.map((b) => b.start)).toEqual(
        [...bands.map((b) => b.start)].sort((a, b) => a - b),
      );
    }
    expect(rows.asia.some((b) => b.id === 'shang')).toBe(true);
    expect(rows.africa.some((b) => b.id === 'classic-kerma')).toBe(true);
  });

  it('places deep-time starts in years ago and continuing ones up to today', () => {
    const ab = rows.oceania.find((b) => b.id === 'aboriginal-australians')!;
    expect(ab.start).toBe(PRESENT_YEAR - 65_000 - 1);
    expect(ab.continuing).toBe(true);
    expect(ab.end).toBe(PRESENT_YEAR);
    const qing = rows.asia.find((b) => b.id === 'qing')!;
    expect([qing.endEarliest, qing.end]).toEqual([1911, 1912]);
  });

  it('lights the bands linked to a polity, and the chosen one', () => {
    expect([...highlightedBands(rows, ['han-dynasty'], null)]).toEqual(['han']);
    expect([...highlightedBands(rows, ['byzantine-empire', null], 'ottoman')].sort()).toEqual([
      'byzantine',
      'ottoman',
    ]);
    expect(highlightedBands(rows, [null, null], null).size).toBe(0);
  });
});

describe('civilization contents', () => {
  it('lists the people of its polities and never pictures prophets or companions', () => {
    const civ = ov.find((c) => c.id === 'umayyad')!;
    const ref: CivilizationRef = {
      ...civ,
      polities: civ.polity_ids.map((id) => ({ id, name: { en: id, ar: null }, start: 0, end: 0 })),
    };
    const figs = tables.figures.parse(figures);
    const b: ChronicleBundle = {
      events: [],
      figures: figs,
      documents: [],
      images: figs.map((f, i) => ({
        id: `img-${i}`,
        subject: { kind: 'figure', id: f.id },
      })) as unknown as ChronicleBundle['images'],
      sources: [],
    };
    const c = civilizationContents(ref, b);
    for (const f of c.figures) expect(f.polity_ids).toContain('umayyad-caliphate');
    const shown = new Set(c.images.map((i) => i.subject.id));
    for (const f of figs)
      if (f.kind === 'prophet' || f.is_companion) expect(shown.has(f.id)).toBe(false);
  });
});

describe('civilizations overview: kinds, Australia and Ādam', () => {
  const recs = tables.civilizations_overview.parse(overview);
  const rows = civilizationRows(recs, tables.early_cultures.parse(early));

  it('every band has a form; cultures and periods are not states', () => {
    for (const bands of Object.values(rows)) for (const b of bands) expect(b.form).toBeTruthy();
    expect(recs.find((r) => r.id === 'vikings')?.kind).toBe('period');
    expect(recs.find((r) => r.id === 'rome')?.kind).toBe('empire');
  });

  it('Australia: peoples and cultures until the British colony (1788), then the Federation (1901)', () => {
    const abo = recs.find((r) => r.id === 'aboriginal-australians')!;
    expect(abo.kind).toBe('culture');
    expect(abo.name.en).toBe('Aboriginal Australian peoples (cultures, not a state)');
    const australian = recs.filter(
      (r) => r.continent === 'oceania' && /Australia|New South Wales/.test(r.name.en),
    );
    for (const r of australian)
      if (r.kind === 'state' || r.kind === 'empire')
        expect('year' in r.start && r.start.year >= 1788).toBe(true);
    const nsw = recs.find((r) => r.id === 'new-south-wales')!;
    const fed = recs.find((r) => r.id === 'australia-federation')!;
    expect([nsw.kind, fed.kind]).toEqual(['state', 'state']);
    expect(nsw.start).toEqual({ year: 1788 });
    expect(fed.start).toEqual({ year: 1901 });
    expect(fed.polity_ids).toContain('commonwealth-of-australia');
  });

  it('Ādam stands before every culture, civilization and settlement band', () => {
    const starts = [
      ...Object.values(rows).flatMap((r) => r.map((b) => b.start)),
      ...tables.early_cultures.parse(early).map((c) => c.valid.start),
    ];
    const adam = firstProphetYear(Math.min(...starts));
    for (const s of starts) expect(adam).toBeLessThan(s);
    expect(PRESENT_YEAR - adam - 1).toBeGreaterThan(65_000); // in deep time, before Madjedbebe
  });
});
