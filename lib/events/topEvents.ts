/**
 * The Top events window above the timeline: a window around the moment sized by era, the six
 * most important events in it (shown in time order), the one nearest the moment, and where
 * the moment sits in the window. Pure and client-safe.
 */
import { whenRange, yearsAgoOf } from '@/lib/chronicle/select';
import type { AtlasEvent } from '@/lib/data/schema';
import { PRESENT_YEAR, ZONE_BOUNDARY_YEARS_AGO, type TimePoint } from '@/lib/time/types';
import type { FocusMode } from '@/lib/url/state';

export const TOP_EVENTS = 6;

/**
 * Half-width of the window in years: ±200 in prehistory (before 3000 BCE), ±50 in antiquity
 * (3000 BCE – 499 CE), ±10 from 500 CE (medieval and modern); ±10% of years ago in deep time.
 */
export function topWindowHalf(t: TimePoint): number {
  if (t.kind === 'ago') return Math.max(1, Math.round(t.yearsAgo * 0.1));
  if (t.year < -3000) return 200;
  if (t.year < 500) return 50;
  return 10;
}

/** The window in years ago: [older, younger] (younger never after 2026). */
export function topWindow(t: TimePoint): [number, number] {
  const now = yearsAgoOf(t);
  const half = topWindowHalf(t);
  return [now + half, Math.max(0, now - half)];
}

/** A years-ago bound as a moment for display: calendar years in recorded history. */
export function boundToTime(ago: number): TimePoint {
  if (ago > ZONE_BOUNDARY_YEARS_AGO) return { kind: 'ago', yearsAgo: ago };
  const astro = PRESENT_YEAR - ago;
  return { kind: 'year', year: astro <= 0 ? astro - 1 : astro };
}

/** Prophets focus filters by tag; the Islamic focus keeps everything (see `focusRank`). */
function inFocus(tags: readonly string[], focus: FocusMode | undefined) {
  return focus !== 'prophets' || tags.includes('prophets');
}

/** Islamic focus: Islamic history first (1), then the rest (0). */
export function focusRank(tags: readonly string[], focus: FocusMode | undefined): number {
  return focus === 'islam' && tags.includes('islam') ? 1 : 0;
}

/** Years between the moment and an event (0 when the moment falls inside it). */
export function distance(e: AtlasEvent, t: TimePoint): number {
  const now = yearsAgoOf(t);
  const [a, z] = whenRange(e.when);
  return now > a ? now - a : now < z ? z - now : 0;
}

/**
 * The six most important events overlapping the window (ties: nearer the moment first),
 * returned in time order (oldest first). Deep-time events only in deep time. The Prophets
 * focus keeps only prophets' events; the Islamic focus ranks Islamic history first and fills
 * the rest of the six with other events.
 */
export function topEvents(
  events: readonly AtlasEvent[],
  t: TimePoint,
  opts: { focus?: FocusMode } = {},
): AtlasEvent[] {
  const [older, younger] = topWindow(t);
  return events
    .filter((e) => !e.tags.includes('deep-time') || t.kind === 'ago')
    .filter((e) => {
      const [a, z] = whenRange(e.when);
      return a >= younger && z <= older && inFocus(e.tags, opts.focus);
    })
    .sort(
      (a, z) =>
        focusRank(z.tags, opts.focus) - focusRank(a.tags, opts.focus) ||
        z.importance - a.importance ||
        distance(a, t) - distance(z, t),
    )
    .slice(0, TOP_EVENTS)
    .sort((a, z) => whenRange(z.when)[0] - whenRange(a.when)[0] || a.id.localeCompare(z.id));
}

/** The event nearest the moment (ties: the more important one). */
export function nearestEvent(list: readonly AtlasEvent[], t: TimePoint): AtlasEvent | null {
  let best: AtlasEvent | null = null;
  for (const e of list)
    if (
      !best ||
      distance(e, t) < distance(best, t) ||
      (distance(e, t) === distance(best, t) && e.importance > best.importance)
    )
      best = e;
  return best;
}

/** Where a years-ago value sits in the window, 0 (oldest end) … 1 (youngest end). */
export function windowFraction(window: [number, number], ago: number): number {
  const [older, younger] = window;
  if (older === younger) return 0.5;
  return Math.min(1, Math.max(0, (older - ago) / (older - younger)));
}

/** The moment an event card jumps to: its start. */
export function eventStart(e: AtlasEvent): TimePoint {
  const v = e.when.kind === 'point' ? e.when.at : e.when.start;
  return 'ago' in v ? { kind: 'ago', yearsAgo: v.ago } : { kind: 'year', year: v.year };
}
