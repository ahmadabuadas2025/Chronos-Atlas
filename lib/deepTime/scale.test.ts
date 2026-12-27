import { describe, expect, it } from 'vitest';
import sacredJson from '@/data/sacred_sequence.json';
import { sacredEntry } from '@/lib/data/schema';
import {
  agoToFraction,
  clusterMarkers,
  decadeTicks,
  fitDeepView,
  fractionToAgo,
  FULL_VIEW,
  inView,
  MIN_SPAN,
  zoomDeepView,
} from './scale';

describe('deep-time log scale', () => {
  it('runs from 13.82 Ga (0) to 5000 BCE = 7,025 years ago (1), monotonically', () => {
    expect(agoToFraction(13_820_000_000)).toBeCloseTo(0, 10);
    expect(agoToFraction(7025)).toBeCloseTo(1, 10);
    expect(agoToFraction(66_000_000)).toBeGreaterThan(agoToFraction(4_540_000_000));
    for (const y of [1e10, 4.54e9, 6.6e7, 315_000, 10_000])
      expect(fractionToAgo(agoToFraction(y)) / y).toBeCloseTo(1, 9);
  });

  it('zoom keeps the view inside the range and no narrower than MIN_SPAN', () => {
    let v = FULL_VIEW;
    for (let i = 0; i < 20; i++) v = zoomDeepView(v, 0.5, 1);
    expect(v.end).toBeCloseTo(1, 10);
    expect(v.end - v.start).toBeCloseTo(MIN_SPAN, 10);
    expect(zoomDeepView(v, 1e6)).toEqual(FULL_VIEW);
    const f = fitDeepView(0.4, 0.5);
    expect(inView(f, 0.4)).toBeGreaterThan(0);
    expect(inView(f, 0.5)).toBeLessThan(1);
  });

  it('clusters markers closer than the gap; they split when the view widens them', () => {
    const ms = [0.5, 0.505, 0.51, 0.9];
    const at = (w: number, v = FULL_VIEW) =>
      clusterMarkers(ms, (m) => inView(v, m) * w, w).map((p) => p.items.length);
    expect(at(1000)).toEqual([3, 1]);
    expect(at(1000, fitDeepView(0.5, 0.51, 0.6))).toEqual([1, 1, 1]);
  });

  it('axis ticks in every view', () => {
    expect(decadeTicks(FULL_VIEW).length).toBeGreaterThanOrEqual(5);
    expect(decadeTicks(zoomDeepView(FULL_VIEW, 0.02, 0.5)).length).toBeGreaterThan(0);
    // The narrowest window around the Earth's formation still has several labels.
    const earth = agoToFraction(4.54e9);
    const narrow = fitDeepView(earth, earth, 0);
    expect(narrow.end - narrow.start).toBeCloseTo(MIN_SPAN, 10);
    expect(decadeTicks(narrow).length).toBeGreaterThanOrEqual(3);
  });
});

describe('sacred lane records', () => {
  const steps = sacredJson as unknown as {
    id: string;
    order: number;
    basis: string;
    quran_refs: string[];
    figure_id: string | null;
  }[];

  it('is ordered Creation → Adam → Shith → Idris → Nuh …, with no dates', () => {
    const ids = [...steps].sort((a, b) => a.order - b.order).map((s) => s.id);
    expect(ids.slice(0, 5)).toEqual([
      'sacred-creation',
      'sacred-adam',
      'sacred-shith',
      'sacred-idris',
      'sacred-nuh',
    ]);
    for (const s of steps) expect(Object.keys(s)).not.toContain('when');
  });

  it('Qur’an-based steps cite references; Shith is from tradition with none', () => {
    for (const s of steps) {
      if (s.basis === 'quran') expect(s.quran_refs.length).toBeGreaterThan(0);
      else expect(s.quran_refs).toEqual([]);
    }
    expect(steps.find((s) => s.id === 'sacred-shith')?.basis).toBe('tradition');
  });

  it('the schema rejects a Qur’an-based step without references and a tradition step citing only the Qur’an', () => {
    const base = steps.find((s) => s.id === 'sacred-idris')!;
    expect(sacredEntry.safeParse({ ...base, quran_refs: [] }).success).toBe(false);
    expect(
      sacredEntry.safeParse({ ...base, basis: 'tradition', quran_refs: [], source_ids: ['quran'] })
        .success,
    ).toBe(false);
    expect(sacredEntry.safeParse(base).success).toBe(true);
  });
});

describe('clusterMarkers spacing', () => {
  it('no two placed centres are closer than the gap', () => {
    const xs = [0, 20, 30, 50, 60, 75, 140, 150, 300];
    const placed = clusterMarkers(xs, (x) => x, 400);
    for (let k = 1; k < placed.length; k++)
      expect(placed[k]!.x - placed[k - 1]!.x).toBeGreaterThanOrEqual(28);
    expect(placed.reduce((n, p) => n + p.items.length, 0)).toBe(xs.length);
  });
});
