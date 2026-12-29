/**
 * Axis ticks for the visible slice of the timeline. Candidates are generated per zone
 * (powers of ten in deep time, round years per era in recorded history), then placed
 * greedily by importance so that no two labels overlap.
 */
import type { Locale } from '@/i18n/routing';
import { uiText } from '@/lib/i18n/catalog';
import { formatNumber } from '@/lib/i18n/text';
import { ERA_SPANS, SEAM, fromPosition, toPosition } from './scale';
import { MAX_YEARS_AGO, MIN_YEAR, ZONE_BOUNDARY_YEARS_AGO, type TimePoint } from './types';
import { toViewFraction, type View } from './view';

export interface Tick {
  key: string;
  /** Position on the whole track (0…1). */
  p: number;
  /** Offset from the inline start of the visible track, in px. */
  x: number;
  label: string;
  major: boolean;
}

interface Candidate {
  p: number;
  label: string;
  priority: number;
}

export type MeasureText = (text: string) => number;

const pluralRules: Record<Locale, Intl.PluralRules> = {
  en: new Intl.PluralRules('en'),
  ar: new Intl.PluralRules('ar'),
};

/** Short deep-time label: "66 Ma", "4.5 Ga", "300 ka" / "٦٦ مليون". */
export function deepTickLabel(yearsAgo: number, locale: Locale): string {
  const unit =
    yearsAgo >= 1e9
      ? { size: 1e9, key: 'time.tickGa' }
      : yearsAgo >= 1e6
        ? { size: 1e6, key: 'time.tickMa' }
        : { size: 1e3, key: 'time.tickKa' };
  const value = Math.round((yearsAgo / unit.size) * 100) / 100;
  const category = pluralRules[locale].select(value);
  return uiText(`${unit.key}.${category}`, locale, { n: formatNumber(value, locale) });
}

/** Short calendar label: "1500", "500 BCE" / "١٥٠٠", "٥٠٠ ق.م". */
export function yearTickLabel(year: number, locale: Locale): string {
  const n = formatNumber(Math.abs(year), locale, { grouping: false });
  return uiText(year < 0 ? 'time.tickBce' : 'time.tickCe', locale, { n });
}

const yearsAgoAt = (p: number): number => {
  const t: TimePoint = fromPosition(p);
  return t.kind === 'ago' ? t.yearsAgo : ZONE_BOUNDARY_YEARS_AGO;
};

function deepCandidates(view: View, locale: Locale): Candidate[] {
  if (view.start >= SEAM) return [];
  const hi = Math.min(MAX_YEARS_AGO, yearsAgoAt(view.start) * 1.0001);
  const lo = Math.max(ZONE_BOUNDARY_YEARS_AGO, yearsAgoAt(Math.min(view.end, SEAM)) * 0.9999);
  const out: Candidate[] = [];
  for (let d = Math.floor(Math.log10(lo)); d <= Math.ceil(Math.log10(hi)); d++) {
    const base = 10 ** d;
    // Two significant digits: 1.0, 1.1 … 9.9 × 10^d.
    for (let k = 10; k < 100; k++) {
      const v = Math.round((k * base) / 10);
      if (v <= lo || v > hi || v <= ZONE_BOUNDARY_YEARS_AGO) continue;
      const priority =
        k === 10 ? 5 : k % 10 === 0 ? (k === 50 || k === 20 ? 4 : 3) : k % 5 === 0 ? 2 : 1;
      out.push({
        p: toPosition({ kind: 'ago', yearsAgo: v }),
        label: deepTickLabel(v, locale),
        priority,
      });
    }
  }
  return out;
}

const NICE = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];

function roundness(year: number): number {
  if (year % 1000 === 0) return 5;
  if (year % 500 === 0) return 4;
  if (year % 100 === 0) return 3;
  if (year % 50 === 0) return 2.5;
  if (year % 10 === 0) return 2;
  return 1;
}

function historyCandidates(view: View, width: number, locale: Locale): Candidate[] {
  if (view.end <= SEAM) return [];
  const pxPerP = width / (view.end - view.start);
  const out: Candidate[] = [];
  for (const s of ERA_SPANS) {
    if (s.p1 < view.start || s.p0 > view.end) continue;
    const pxPerYear = ((s.p1 - s.p0) / (s.a1 - s.a0)) * pxPerP;
    const interval = NICE.find((n) => n * pxPerYear >= 28) ?? 1000;
    const first = Math.ceil(s.era.start / interval) * interval;
    for (let y = first; y <= s.era.end; y += interval) {
      if (y === 0) continue;
      const p = toPosition({ kind: 'year', year: y });
      if (p < view.start || p > view.end) continue;
      const seam = y === MIN_YEAR;
      out.push({ p, label: yearTickLabel(y, locale), priority: seam ? 6 : roundness(y) });
    }
  }
  return out;
}

/**
 * Space kept free at each end of the track (px): the first and last labels never touch the
 * lane names at the start or the panel edge at the end.
 */
export const EDGE_PAD = 12;
/** Allowance on a measured width: canvas measuring and the rendered text can differ by a few px. */
const slack = (w: number) => w * 1.04 + 2;

/**
 * Ticks for a view `width` px wide. `measure` returns a label's rendered width in px;
 * labels are kept `gap` px apart and fully inside the track, `EDGE_PAD` px from either end.
 */
export function ticksForView(
  view: View,
  width: number,
  locale: Locale,
  measure: MeasureText,
  gap = 14,
): Tick[] {
  if (width <= 0) return [];
  const candidates = [...deepCandidates(view, locale), ...historyCandidates(view, width, locale)];
  candidates.sort((a, b) => b.priority - a.priority || a.p - b.p);

  const placed: { l: number; r: number; tick: Tick }[] = [];
  for (const c of candidates) {
    const x = toViewFraction(view, c.p) * width;
    const w = slack(measure(c.label));
    const l = x - w / 2;
    const r = x + w / 2;
    if (l < EDGE_PAD || r > width - EDGE_PAD) continue;
    if (placed.some((o) => l < o.r + gap && r > o.l - gap)) continue;
    placed.push({
      l,
      r,
      tick: { key: `${c.label}@${c.p}`, p: c.p, x, label: c.label, major: c.priority >= 3 },
    });
  }
  return placed.map((o) => o.tick).sort((a, b) => a.p - b.p);
}
