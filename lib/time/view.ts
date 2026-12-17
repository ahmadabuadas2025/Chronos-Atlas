/**
 * The zoom lens: which slice of the track [start, end] (in positions 0…1) is on screen.
 */
import { SEAM } from './scale';

export interface View {
  start: number;
  end: number;
}

export const ZONE_VIEWS = {
  all: { start: 0, end: 1 },
  deep: { start: 0, end: SEAM },
  history: { start: SEAM, end: 1 },
} as const satisfies Record<string, View>;

export type ZoneView = keyof typeof ZONE_VIEWS;

/** Narrowest view: 0.2% of the track (about 14 years in the modern era). */
export const MIN_SPAN = 0.002;

export function clampView({ start, end }: View): View {
  let span = Math.min(1, Math.max(MIN_SPAN, end - start));
  let s = start;
  if (s < 0) s = 0;
  if (s + span > 1) s = 1 - span;
  if (span === 1) s = 0;
  span = Math.min(span, 1 - s);
  return { start: s, end: s + span };
}

/** Zoom by a factor (> 1 zooms in) keeping `anchor` (a position) where it is on screen. */
export function zoomView(view: View, factor: number, anchor: number): View {
  const span = view.end - view.start;
  const next = Math.min(1, Math.max(MIN_SPAN, span / factor));
  const ratio = span === 0 ? 0.5 : (anchor - view.start) / span;
  return clampView({ start: anchor - ratio * next, end: anchor - ratio * next + next });
}

/** Pan the view the least amount needed to show position p (with a small margin). */
export function revealInView(view: View, p: number, margin = 0.04): View {
  const span = view.end - view.start;
  const m = span * margin;
  if (p < view.start + m) return clampView({ start: p - m, end: p - m + span });
  if (p > view.end - m) return clampView({ start: p + m - span, end: p + m });
  return view;
}

/** Fraction across the visible track (0 = inline start, 1 = inline end). */
export function toViewFraction(view: View, p: number): number {
  return (p - view.start) / (view.end - view.start);
}

export function fromViewFraction(view: View, f: number): number {
  return view.start + f * (view.end - view.start);
}

export function viewsEqual(a: View, b: View): boolean {
  return Math.abs(a.start - b.start) < 1e-9 && Math.abs(a.end - b.end) < 1e-9;
}
