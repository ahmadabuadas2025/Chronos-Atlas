import { describe, expect, it } from 'vitest';
import { toPosition } from '@/lib/time/scale';
import { MAX_YEARS_AGO, ZONE_BOUNDARY_YEARS_AGO } from '@/lib/time/types';
import { deepTime } from './deepTime';

describe('data/deep-time.json', () => {
  it('validates (zod) and every record has a source with a URL and access year', () => {
    for (const r of [...deepTime.markers, ...deepTime.eras]) {
      expect(r.sources.length).toBeGreaterThan(0);
      for (const s of r.sources) {
        expect(s.url).toMatch(/^https:\/\//);
        expect(s.accessed).toBe(2026);
      }
    }
  });

  it('keeps each central value inside its range', () => {
    for (const m of deepTime.markers) {
      if (m.range) expect(m.range.min <= m.yearsAgo && m.yearsAgo <= m.range.max).toBe(true);
    }
  });

  it('records first life as ~3.7 bn with the 3.48–4.1 bn range', () => {
    const life = deepTime.markers.find((m) => m.id === 'first-life')!;
    expect(life.yearsAgo).toBe(3.7e9);
    expect(life.range).toEqual({ min: 3.48e9, max: 4.1e9 });
    expect(life.certainty).toBe('low');
  });

  it('has contiguous eras from the Big Bang to the 5000 BCE seam', () => {
    const eras = deepTime.eras;
    for (let i = 1; i < eras.length; i++) expect(eras[i]!.from).toBe(eras[i - 1]!.to);
    expect(eras[0]!.from).toBeLessThanOrEqual(MAX_YEARS_AGO);
    expect(eras.at(-1)!.to).toBe(ZONE_BOUNDARY_YEARS_AGO);
  });

  it('lists markers oldest first, all inside deep time', () => {
    const ps = deepTime.markers.map((m) => toPosition({ kind: 'ago', yearsAgo: m.yearsAgo }));
    for (let i = 1; i < ps.length; i++) expect(ps[i]!).toBeGreaterThan(ps[i - 1]!);
    for (const p of ps) expect(p).toBeLessThan(0.3);
  });
});
