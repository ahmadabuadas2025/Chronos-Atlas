import { MIN_YEAR, PRESENT_YEAR } from '@/lib/time/types';

/**
 * Centuries of recorded history, the unit the events are loaded and ranked in. Numbered as
 * people say them, with no year 0: 1 = 1–100 CE, 21 = 2001–2100; −1 = 100–1 BCE, −50 =
 * 5000–4901 BCE.
 */
export type Century = number;

export const FIRST_CENTURY: Century = centuryOf(MIN_YEAR);
export const LAST_CENTURY: Century = centuryOf(PRESENT_YEAR);

export function centuryOf(year: number): Century {
  if (year === 0) throw new RangeError('no year 0');
  return year > 0 ? Math.ceil(year / 100) : -Math.ceil(-year / 100);
}

/** First and last calendar year of a century ([-5000, -4901] for −50; [1901, 2000] for 20). */
export function centuryBounds(c: Century): [number, number] {
  if (c === 0 || !Number.isInteger(c)) throw new RangeError(`not a century: ${c}`);
  return c > 0 ? [(c - 1) * 100 + 1, c * 100] : [c * 100, (c + 1) * 100 - 1];
}

/** The century before or after (skipping 0). */
export function stepCentury(c: Century, by: 1 | -1): Century {
  const n = c + by;
  return n === 0 ? by : n;
}

/** Every century from the first (5000 BCE) to the present one, in order. */
export function allCenturies(): Century[] {
  const out: Century[] = [];
  for (let c = FIRST_CENTURY; c <= LAST_CENTURY; c = stepCentury(c, 1)) out.push(c);
  return out;
}

/** Whether a span of calendar years overlaps a century. */
export function inCentury(c: Century, start: number, end: number): boolean {
  const [a, z] = centuryBounds(c);
  return start <= z && end >= a;
}

/** The centuries a span of years touches (clamped to recorded history). */
export function centuriesOf(start: number, end: number): Century[] {
  const a = centuryOf(Math.max(start, MIN_YEAR));
  const z = centuryOf(Math.min(Math.max(end, start), PRESENT_YEAR));
  const out: Century[] = [];
  for (let c = a; c <= z; c = stepCentury(c, 1)) out.push(c);
  return out;
}

/**
 * Which tiers the Events lane shows for how many years are in view: the whole timeline →
 * tier 1 only; a few centuries (≤ 600 years) → tiers 1–2; a century or less → all.
 */
export function tiersForSpan(years: number): 1 | 2 | 3 {
  if (years <= 150) return 3;
  if (years <= 600) return 2;
  return 1;
}

/** The most events a century may have (the owner's targets, as maximums). */
export function centuryCap(c: Century): number {
  return c <= -11 ? 10 : 70;
}

interface TimeValueLike {
  year?: number;
  ago?: number;
  earliest?: number;
  latest?: number;
}
type WhenLike =
  { kind: 'point'; at: TimeValueLike } | { kind: 'span'; start: TimeValueLike; end: TimeValueLike };

/**
 * An event's calendar-year span (its published range included), or null for deep-time events.
 * Years-ago values are not calendar years: those events stay on the deep-time scale.
 */
export function calendarSpan(w: WhenLike): [number, number] | null {
  const a = w.kind === 'point' ? w.at : w.start;
  const z = w.kind === 'point' ? w.at : w.end;
  if (a.year === undefined || z.year === undefined) return null;
  return [a.earliest ?? a.year, z.latest ?? z.year];
}
