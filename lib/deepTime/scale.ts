/**
 * The deep-time view's own log scale: 13.82 billion years ago (just before the Big Bang) at
 * fraction 0, 5000 BCE (7,025 years ago, the seam with recorded history) at fraction 1, by
 * log10(years ago). A view is a window [start, end] of that range; markers closer than a
 * minimum gap on screen are drawn as one cluster, which splits as the view narrows.
 */
import {
  MAX_YEARS_AGO as DEEP_TIME_MAX_YEARS_AGO,
  ZONE_BOUNDARY_YEARS_AGO as SEAM_YEARS_AGO,
} from '@/lib/time/types';

const U0 = Math.log10(DEEP_TIME_MAX_YEARS_AGO);
const U1 = Math.log10(SEAM_YEARS_AGO);

export interface DeepView {
  start: number;
  end: number;
}

export const FULL_VIEW: DeepView = { start: 0, end: 1 };
/** Narrowest window: about a 1.06× ratio of years ago across the track (4.567 vs 4.54 Ga apart). */
export const MIN_SPAN = 0.004;

/** Fraction 0…1 of the whole deep-time range for a value in years ago (clamped). */
export function agoToFraction(yearsAgo: number): number {
  const u = Math.log10(Math.max(SEAM_YEARS_AGO, Math.min(DEEP_TIME_MAX_YEARS_AGO, yearsAgo)));
  return (U0 - u) / (U0 - U1);
}

export function fractionToAgo(f: number): number {
  return 10 ** (U0 - Math.min(1, Math.max(0, f)) * (U0 - U1));
}

/** Position 0…1 inside a view (may fall outside for values off screen). */
export const inView = (v: DeepView, f: number) => (f - v.start) / (v.end - v.start);

export function clampDeepView({ start, end }: DeepView): DeepView {
  let span = Math.min(1, Math.max(MIN_SPAN, end - start));
  let s = Math.min(Math.max(0, start), 1 - span);
  if (!Number.isFinite(s)) s = 0;
  span = Math.min(span, 1 - s);
  return { start: s, end: s + span };
}

/** Zoom by `factor` (< 1 zooms in) around `anchor`, a fraction 0…1 of the track. */
export function zoomDeepView(v: DeepView, factor: number, anchor = 0.5): DeepView {
  const at = v.start + anchor * (v.end - v.start);
  const span = (v.end - v.start) * factor;
  return clampDeepView({ start: at - anchor * span, end: at - anchor * span + span });
}

/** A view that shows [a, b] (fractions of the whole range) with a margin. */
export function fitDeepView(a: number, b: number, margin = 0.15): DeepView {
  const span = Math.max(MIN_SPAN, b - a);
  return clampDeepView({ start: a - span * margin, end: b + span * margin });
}

/** Linear interpolation between two views, for an animated zoom. */
export const mixViews = (a: DeepView, b: DeepView, k: number): DeepView => ({
  start: a.start + (b.start - a.start) * k,
  end: a.end + (b.end - a.end) * k,
});

export interface Placed<M> {
  /** Pixels from the start of the track. */
  x: number;
  items: M[];
}

/**
 * Group markers whose positions (px) lie within `gap` of the group's first one, then merge
 * groups whose centres are closer than `gap`. A group of one is a marker; larger groups are
 * clusters. Off-screen markers are left out.
 */
export function clusterMarkers<M>(
  items: readonly M[],
  xOf: (m: M) => number,
  width: number,
  gap = 28,
): Placed<M>[] {
  const on = items
    .map((m) => ({ m, x: xOf(m) }))
    .filter((p) => p.x >= -1 && p.x <= width + 1)
    .sort((a, b) => a.x - b.x);
  const groups: { lo: number; hi: number; items: M[] }[] = [];
  for (const p of on) {
    const last = groups[groups.length - 1];
    if (last && p.x - last.lo < gap) {
      last.items.push(p.m);
      last.hi = p.x;
    } else groups.push({ lo: p.x, hi: p.x, items: [p.m] });
  }
  // A group sits at the middle of its members, which can bring it within `gap` of the next:
  // merge until every centre is at least `gap` from its neighbours (44px buttons then leave
  // each other a 24px target, WCAG 2.5.8).
  const mid = (g: { lo: number; hi: number }) => (g.lo + g.hi) / 2;
  for (let k = 0; k + 1 < groups.length; ) {
    const a = groups[k]!;
    const b = groups[k + 1]!;
    if (mid(b) - mid(a) < gap) {
      groups.splice(k, 2, { lo: a.lo, hi: b.hi, items: [...a.items, ...b.items] });
      k = Math.max(0, k - 1);
    } else k++;
  }
  return groups.map((g) => ({ x: mid(g), items: g.items }));
}

/** A "nice" step (1, 2 or 5 × 10^k) near `raw`. */
function niceStep(raw: number): number {
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p;
}

/**
 * Axis ticks inside the view, as [years ago, fraction in view]: powers of ten (10 Ga, 1 Ga,
 * 100 Ma …) when the view spans decades; in narrow views, evenly spaced round values
 * (4.52, 4.54, 4.56 Ga …) so the axis never runs empty.
 */
export function decadeTicks(v: DeepView): [number, number][] {
  const out: [number, number][] = [];
  for (let e = 10; e >= 3; e--) {
    const f = inView(v, agoToFraction(10 ** e));
    if (f >= 0 && f <= 1) out.push([10 ** e, f]);
  }
  if (out.length < 3) {
    out.length = 0;
    const hi = fractionToAgo(v.start);
    const lo = fractionToAgo(v.end);
    const step = niceStep((hi - lo) / 4);
    for (let y = Math.ceil(lo / step) * step; y <= hi; y += step) {
      const f = inView(v, agoToFraction(y));
      if (f >= 0 && f <= 1) out.push([y, f]);
    }
  }
  return out.sort((a, b) => a[1] - b[1]);
}
