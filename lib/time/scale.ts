/**
 * The two-zone timeline scale. Position p runs from 0 (13.82 billion years ago) to 1 (2026).
 *
 * - Deep time, p ∈ [0, SEAM]: logarithmic in years ago, from 13.8 Ga down to the seam
 *   at 5000 BCE (7,025 years ago). Each factor of ten gets the same width.
 * - Recorded history, p ∈ [SEAM, 1]: piecewise linear in years, one piece per era
 *   (lib/time/eras.ts), each era's width proportional to its weight.
 *
 * The seam is continuous: 5000 BCE and 7,025 years ago are the same point, p = SEAM.
 * Calendar years are mapped through the astronomical count (1 BCE = 0) so there is no gap
 * where year 0 would be.
 */
import { HISTORY_ERAS, type HistoryEra } from './eras';
import {
  MAX_YEARS_AGO,
  MIN_YEAR,
  PRESENT_YEAR,
  ZONE_BOUNDARY_YEARS_AGO,
  type TimePoint,
} from './types';

export { formatTime, formatTimeParts } from './format';

/** Share of the track given to deep time. */
export const SEAM = 0.3;

const LN_MAX = Math.log(MAX_YEARS_AGO);
const LN_SEAM = Math.log(ZONE_BOUNDARY_YEARS_AGO);

/** Calendar year -> astronomical year (1 BCE = 0, 2 BCE = -1). */
export const toAstro = (year: number) => (year < 0 ? year + 1 : year);
/** Astronomical year -> calendar year (no year 0). */
export const fromAstro = (astro: number) => (astro <= 0 ? astro - 1 : astro);

interface EraSpan {
  era: HistoryEra;
  a0: number;
  a1: number;
  p0: number;
  p1: number;
}

const totalWeight = HISTORY_ERAS.reduce((s, e) => s + e.weight, 0);
export const ERA_SPANS: readonly EraSpan[] = (() => {
  let p = SEAM;
  return HISTORY_ERAS.map((era) => {
    const share = ((1 - SEAM) * era.weight) / totalWeight;
    const span = { era, a0: toAstro(era.start), a1: toAstro(era.end), p0: p, p1: p + share };
    p += share;
    return span;
  });
})();

const LAST_SPAN = ERA_SPANS[ERA_SPANS.length - 1]!;
const FIRST_SPAN = ERA_SPANS[0]!;

function spanForAstro(astro: number, side: 'before' | 'after' = 'after'): EraSpan {
  // At a boundary, 'after' picks the later era and 'before' the earlier one.
  for (const s of ERA_SPANS) {
    if (side === 'after' ? astro < s.a1 : astro <= s.a1) return s;
  }
  return LAST_SPAN;
}

/** Years before 2026 for any point (2026 -> 0, 5000 BCE -> 7,025). */
export function yearsAgoOf(t: TimePoint): number {
  return t.kind === 'ago' ? t.yearsAgo : PRESENT_YEAR - toAstro(t.year);
}

/** Normalize: deep-time points at or after the seam become calendar years. */
export function normalize(t: TimePoint): TimePoint {
  if (t.kind === 'ago') {
    if (t.yearsAgo <= ZONE_BOUNDARY_YEARS_AGO) {
      return { kind: 'year', year: fromAstro(PRESENT_YEAR - Math.max(0, Math.round(t.yearsAgo))) };
    }
    return { kind: 'ago', yearsAgo: Math.min(MAX_YEARS_AGO, t.yearsAgo) };
  }
  const astro = Math.min(PRESENT_YEAR, Math.max(toAstro(MIN_YEAR), Math.round(toAstro(t.year))));
  return { kind: 'year', year: fromAstro(astro) };
}

/** Position on the track, 0 (13.8 Ga) … 1 (2026). */
export function toPosition(t: TimePoint): number {
  const n = normalize(t);
  if (n.kind === 'ago') {
    return (SEAM * (LN_MAX - Math.log(n.yearsAgo))) / (LN_MAX - LN_SEAM);
  }
  const astro = toAstro(n.year);
  const s = spanForAstro(astro);
  return s.p0 + ((astro - s.a0) / (s.a1 - s.a0)) * (s.p1 - s.p0);
}

/**
 * The moment at a position: an integer calendar year in recorded history, an integer
 * number of years ago in deep time. Use snapToStep for round values.
 */
export function fromPosition(p: number): TimePoint {
  const q = Math.min(1, Math.max(0, p));
  if (q < SEAM) {
    const yearsAgo = Math.round(Math.exp(LN_MAX - (q / SEAM) * (LN_MAX - LN_SEAM)));
    return normalize({ kind: 'ago', yearsAgo });
  }
  const s = ERA_SPANS.find((sp) => q <= sp.p1) ?? LAST_SPAN;
  const astro = Math.round(s.a0 + ((q - s.p0) / (s.p1 - s.p0)) * (s.a1 - s.a0));
  return normalize({ kind: 'year', year: fromAstro(astro) });
}

/** Deep-time step: one unit of the second significant digit (66 Ma -> 1 Ma, 300 ka -> 10 ka). */
export function deepStep(yearsAgo: number): number {
  return 10 ** Math.max(2, Math.floor(Math.log10(yearsAgo)) - 1);
}

/**
 * The keyboard step at a moment, in years. Recorded history uses the era's step;
 * deep time scales with magnitude.
 */
export function stepAt(t: TimePoint): number {
  const n = normalize(t);
  if (n.kind === 'ago') return deepStep(n.yearsAgo);
  return spanForAstro(toAstro(n.year)).era.step;
}

/** The era a calendar year belongs to. */
export function eraAt(year: number): HistoryEra {
  return spanForAstro(toAstro(year)).era;
}

const EPS = 1e-9;

/** Next calendar year on the step grid. The grid skips 0: …, -10, 1, 10, … */
function stepYear(year: number, dir: 1 | -1): TimePoint {
  const astro = toAstro(year);
  const span = spanForAstro(astro, dir > 0 ? 'after' : 'before');
  const step = span.era.step;
  // Work on the calendar number line, where grid points are multiples of the step.
  const c = year === 1 ? 0 : year; // 1 CE sits where 0 would be on the grid
  let next =
    dir > 0 ? Math.floor(c / step + EPS) * step + step : Math.ceil(c / step - EPS) * step - step;
  if (next === 0) next = 1; // landing on the gap: 1 CE
  if (dir < 0 && year === 1) next = -step;
  if (next < MIN_YEAR) return { kind: 'ago', yearsAgo: nextDeep(ZONE_BOUNDARY_YEARS_AGO, -1) };
  return normalize({ kind: 'year', year: Math.min(PRESENT_YEAR, next) });
}

/** Next years-ago value on the deep grid; dir +1 = later (fewer years ago). */
function nextDeep(yearsAgo: number, dir: 1 | -1): number {
  if (dir > 0) {
    const step = deepStep(yearsAgo * (1 - EPS));
    return Math.ceil(yearsAgo / step - EPS) * step - step;
  }
  const step = deepStep(yearsAgo);
  return Math.floor(yearsAgo / step + EPS) * step + step;
}

/** One step later (+1) or earlier (-1), crossing the seam in either direction. */
export function stepTime(t: TimePoint, dir: 1 | -1, count = 1): TimePoint {
  let cur = normalize(t);
  for (let i = 0; i < count; i++) {
    if (cur.kind === 'year') {
      if (dir > 0 && cur.year === PRESENT_YEAR) break;
      cur = stepYear(cur.year, dir);
    } else {
      if (dir < 0 && cur.yearsAgo >= MAX_YEARS_AGO) break;
      const yearsAgo = nextDeep(cur.yearsAgo, dir);
      // Crossing the seam lands exactly on 5000 BCE.
      cur = yearsAgo <= ZONE_BOUNDARY_YEARS_AGO ? SEAM_TIME : normalize({ kind: 'ago', yearsAgo });
    }
  }
  return cur;
}

/** Round a dragged position's moment to a readable value (deep time: 3 significant digits). */
export function snapForDrag(t: TimePoint): TimePoint {
  const n = normalize(t);
  if (n.kind === 'year') return n;
  const unit = deepStep(n.yearsAgo) / 10;
  return normalize({ kind: 'ago', yearsAgo: Math.max(unit, Math.round(n.yearsAgo / unit) * unit) });
}

export const START: TimePoint = { kind: 'ago', yearsAgo: MAX_YEARS_AGO };
export const END: TimePoint = { kind: 'year', year: PRESENT_YEAR };
export const SEAM_TIME: TimePoint = { kind: 'year', year: MIN_YEAR };
export { FIRST_SPAN };
