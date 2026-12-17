import { describe, expect, it } from 'vitest';
import { HISTORY_ERAS } from './eras';
import { applyAction, keyToAction } from './keys';
import {
  END,
  ERA_SPANS,
  SEAM,
  START,
  deepStep,
  fromPosition,
  normalize,
  snapForDrag,
  stepAt,
  stepTime,
  toPosition,
  yearsAgoOf,
} from './scale';
import {
  MAX_YEARS_AGO,
  MIN_YEAR,
  PRESENT_YEAR,
  ZONE_BOUNDARY_YEARS_AGO,
  type TimePoint,
} from './types';

const year = (y: number): TimePoint => ({ kind: 'year', year: y });
const ago = (n: number): TimePoint => ({ kind: 'ago', yearsAgo: n });

describe('toPosition / fromPosition', () => {
  it('maps the ends of the track', () => {
    expect(toPosition(START)).toBe(0);
    expect(toPosition(END)).toBeCloseTo(1, 12);
    expect(fromPosition(0)).toEqual(ago(MAX_YEARS_AGO));
    expect(fromPosition(1)).toEqual(year(PRESENT_YEAR));
  });

  it('round-trips every calendar year (no year 0)', () => {
    for (let y = MIN_YEAR; y <= PRESENT_YEAR; y++) {
      if (y === 0) continue;
      expect(fromPosition(toPosition(year(y)))).toEqual(year(y));
    }
  });

  it('round-trips integer years-ago across deep time', () => {
    const samples = [
      7026,
      7100,
      9999,
      11_700,
      315_000,
      3_300_000,
      66_000_000,
      538_800_000,
      4_540_000_000,
      13_787_000_000,
      MAX_YEARS_AGO,
    ];
    for (const n of samples) expect(fromPosition(toPosition(ago(n)))).toEqual(ago(n));
  });

  it('round-trips positions within one unit of resolution', () => {
    for (let i = 0; i <= 2000; i++) {
      const p = i / 2000;
      const back = toPosition(fromPosition(p));
      // History: one year is < 0.0004 of the track; deep time: integer rounding is far finer.
      expect(Math.abs(back - p)).toBeLessThan(4e-4);
    }
  });

  it('meets at the seam: 5000 BCE is 7,025 years ago', () => {
    expect(ZONE_BOUNDARY_YEARS_AGO).toBe(7025);
    expect(yearsAgoOf(year(MIN_YEAR))).toBe(7025);
    expect(toPosition(year(MIN_YEAR))).toBe(SEAM);
    expect(toPosition(ago(7025))).toBe(SEAM);
    expect(fromPosition(SEAM)).toEqual(year(MIN_YEAR));
    // Just before the seam is still deep time, just after is still 5000 BCE or later.
    expect(fromPosition(SEAM - 1e-4)).toMatchObject({ kind: 'ago' });
    expect(toPosition(ago(7026))).toBeLessThan(SEAM);
    expect(toPosition(year(-4999))).toBeGreaterThan(SEAM);
  });

  it('is strictly monotonic in time', () => {
    const points: TimePoint[] = [
      ago(MAX_YEARS_AGO),
      ago(13_787_000_000),
      ago(4_540_000_000),
      ago(66_000_000),
      ago(315_000),
      ago(11_700),
      ago(7026),
      year(-5000),
      year(-4999),
      year(-3000),
      year(-1200),
      year(-500),
      year(-2),
      year(-1),
      year(1),
      year(2),
      year(500),
      year(632),
      year(1500),
      year(1800),
      year(2025),
      year(2026),
    ];
    const ps = points.map(toPosition);
    for (let i = 1; i < ps.length; i++) expect(ps[i]!).toBeGreaterThan(ps[i - 1]!);
    // And fromPosition never goes backwards in time as p grows.
    let prev = Infinity;
    for (let i = 0; i <= 5000; i++) {
      const n = yearsAgoOf(fromPosition(i / 5000));
      expect(n).toBeLessThanOrEqual(prev);
      prev = n;
    }
  });

  it('never produces year 0', () => {
    for (let i = 0; i <= 20_000; i++) {
      const t = fromPosition(SEAM + ((1 - SEAM) * i) / 20_000);
      expect(t.kind === 'year' && t.year === 0).toBe(false);
    }
    expect(normalize(year(0))).toEqual(year(-1));
  });

  it('gives deep time 30% of the track and each era its weighted share', () => {
    expect(SEAM).toBe(0.3);
    const total = HISTORY_ERAS.reduce((s, e) => s + e.weight, 0);
    for (const s of ERA_SPANS) expect(s.p1 - s.p0).toBeCloseTo((0.7 * s.era.weight) / total, 12);
    expect(ERA_SPANS.at(-1)!.p1).toBeCloseTo(1, 12);
    // Each decade of deep time has the same width (log scale).
    const w1 = toPosition(ago(1e6)) - toPosition(ago(1e7));
    const w2 = toPosition(ago(1e9)) - toPosition(ago(1e10));
    expect(w1).toBeCloseTo(w2, 12);
  });
});

describe('steps', () => {
  it('uses the era step in recorded history', () => {
    expect(stepAt(year(-4000))).toBe(50);
    expect(stepAt(year(-2000))).toBe(25);
    expect(stepAt(year(-800))).toBe(10);
    expect(stepAt(year(1))).toBe(10);
    expect(stepAt(year(632))).toBe(5);
    expect(stepAt(year(1683))).toBe(1);
    expect(stepAt(year(1969))).toBe(1);
  });

  it('scales with magnitude in deep time', () => {
    expect(deepStep(7026)).toBe(100);
    expect(stepAt(ago(315_000))).toBe(10_000);
    expect(stepAt(ago(66_000_000))).toBe(1_000_000);
    expect(stepAt(ago(4_540_000_000))).toBe(100_000_000);
    expect(stepAt(ago(MAX_YEARS_AGO))).toBe(1_000_000_000);
  });

  it('snaps to the step grid and skips year 0 both ways', () => {
    expect(stepTime(year(632), 1)).toEqual(year(635));
    expect(stepTime(year(632), -1)).toEqual(year(630));
    expect(stepTime(year(-10), 1)).toEqual(year(1));
    expect(stepTime(year(1), 1)).toEqual(year(10));
    expect(stepTime(year(10), -1)).toEqual(year(1));
    expect(stepTime(year(1), -1)).toEqual(year(-10));
    expect(stepTime(year(-1), 1)).toEqual(year(1));
  });

  it('switches step size at era boundaries', () => {
    expect(stepTime(year(1500), 1)).toEqual(year(1501)); // early modern: 1
    expect(stepTime(year(1500), -1)).toEqual(year(1495)); // post-classical: 5
    expect(stepTime(year(-3000), -1)).toEqual(year(-3050)); // neolithic: 50
    expect(stepTime(year(-3000), 1)).toEqual(year(-2975)); // bronze: 25
  });

  it('crosses the seam in both directions', () => {
    expect(stepTime(year(MIN_YEAR), -1)).toEqual(ago(7100));
    expect(stepTime(ago(7100), 1)).toEqual(year(MIN_YEAR));
    expect(stepTime(ago(10_000), 1)).toEqual(ago(9900));
    expect(stepTime(ago(9900), -1)).toEqual(ago(10_000));
    expect(stepTime(ago(10_000), -1)).toEqual(ago(11_000));
  });

  it('stops at both ends', () => {
    expect(stepTime(END, 1)).toEqual(END);
    expect(stepTime(START, -1)).toEqual(START);
    expect(stepTime(START, 1)).toEqual(ago(13_000_000_000));
  });

  it('steps through every era from start to end without getting stuck', () => {
    let t: TimePoint = START;
    let n = 0;
    while (!(t.kind === 'year' && t.year === PRESENT_YEAR)) {
      const next = stepTime(t, 1, 10);
      expect(yearsAgoOf(next)).toBeLessThan(yearsAgoOf(t));
      t = next;
      if (++n > 10_000) throw new Error('stuck');
    }
  });

  it('rounds dragged deep-time values to three significant digits', () => {
    expect(snapForDrag(ago(66_043_211))).toEqual(ago(66_000_000));
    expect(snapForDrag(ago(4_567_300_000))).toEqual(ago(4_570_000_000));
    expect(snapForDrag(year(1683))).toEqual(year(1683));
  });
});

describe('keyboard', () => {
  it('moves later with the arrow pointing to the present, in both directions', () => {
    expect(keyToAction('ArrowRight', 'ltr')).toEqual({ steps: 1 });
    expect(keyToAction('ArrowLeft', 'ltr')).toEqual({ steps: -1 });
    // RTL: the present is on the left.
    expect(keyToAction('ArrowLeft', 'rtl')).toEqual({ steps: 1 });
    expect(keyToAction('ArrowRight', 'rtl')).toEqual({ steps: -1 });
    expect(keyToAction('ArrowUp', 'rtl')).toEqual({ steps: 1 });
    expect(keyToAction('ArrowDown', 'ltr')).toEqual({ steps: -1 });
  });

  it('pages ten steps and jumps to the ends', () => {
    expect(keyToAction('PageUp', 'ltr')).toEqual({ steps: 10 });
    expect(keyToAction('PageDown', 'rtl')).toEqual({ steps: -10 });
    expect(applyAction(year(632), { steps: 10 })).toEqual(year(680)); // 635, 640, … 680
    expect(applyAction(year(632), { to: 'start' })).toEqual(START);
    expect(applyAction(year(632), { to: 'end' })).toEqual(END);
    expect(keyToAction('a', 'ltr')).toBeNull();
  });
});
