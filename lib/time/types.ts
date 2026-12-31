/**
 * A moment on the global timeline.
 * - Recorded history: an integer calendar year. BCE is negative, and there is no year 0.
 * - Deep time: years before present (`yearsAgo`), used before 5000 BCE.
 */
export type TimePoint = { kind: 'year'; year: number } | { kind: 'ago'; yearsAgo: number };

export const PRESENT_YEAR = 2026;
/** Earliest calendar year on the recorded-history scale. */
export const MIN_YEAR = -5000;
/**
 * Earliest calendar year an early culture or settlement may start (data/early_cultures.json).
 * The Prophets lane places Ādam (scripture gives no date) just before it, so he comes first.
 */
export const EARLY_MIN_YEAR = -12000;
/** 5000 BCE expressed as years ago (2026 + 5000 - 1, since there is no year 0). */
export const ZONE_BOUNDARY_YEARS_AGO = PRESENT_YEAR - MIN_YEAR - 1;
/** Start of the track: just before the Big Bang (13.787 ± 0.020 Ga, Planck 2018), so its range fits. */
export const MAX_YEARS_AGO = 13_820_000_000;

export function isValidYear(year: number): boolean {
  return Number.isInteger(year) && year !== 0 && year >= MIN_YEAR && year <= PRESENT_YEAR;
}

export function isValidYearsAgo(yearsAgo: number): boolean {
  return (
    Number.isFinite(yearsAgo) && yearsAgo > ZONE_BOUNDARY_YEARS_AGO && yearsAgo <= MAX_YEARS_AGO
  );
}

export function isValidTimePoint(t: TimePoint): boolean {
  return t.kind === 'year' ? isValidYear(t.year) : isValidYearsAgo(t.yearsAgo);
}

export function timePointsEqual(a: TimePoint, b: TimePoint): boolean {
  if (a.kind === 'year' && b.kind === 'year') return a.year === b.year;
  if (a.kind === 'ago' && b.kind === 'ago') return a.yearsAgo === b.yearsAgo;
  return false;
}

/** Step a calendar year, skipping the non-existent year 0 and clamping to the recorded range. */
export function addYears(year: number, delta: number): number {
  // Map to a continuous axis where 1 BCE = 0, 1 CE = 1.
  const astro = year < 0 ? year + 1 : year;
  let next = astro + delta;
  const minAstro = MIN_YEAR + 1;
  next = Math.max(minAstro, Math.min(PRESENT_YEAR, next));
  return next <= 0 ? next - 1 : next;
}
