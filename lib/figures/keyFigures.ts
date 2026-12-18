/**
 * Key figures: who the panel lists at a moment and in what order, which polity a figure
 * belongs to then, and the Prophets / Rulers timeline lanes (items and non-overlapping label
 * rows). Pure and client-safe (type imports only).
 */
import { lifeRange, reigningAt, yearsAgoOf } from '@/lib/chronicle/select';
import type { Figure } from '@/lib/data/schema';
import type { TimePoint } from '@/lib/time/types';
import type { FocusMode } from '@/lib/url/state';

export const FIGURE_FILTERS = ['all', 'prophets', 'rulers', 'scholars'] as const;
export type FigureFilter = (typeof FIGURE_FILTERS)[number];

export function matchesFilter(f: Pick<Figure, 'kind'>, filter: FigureFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'prophets') return f.kind === 'prophet';
  if (filter === 'rulers') return f.kind === 'ruler';
  return f.kind === 'scholar';
}

/** Caliphs and other Muslim rulers: rulers of Islamic polities, tagged `islam` in the data. */
export const isMuslimRuler = (f: Pick<Figure, 'kind' | 'tags'>) =>
  f.kind === 'ruler' && f.tags.includes('islam');

export interface KeyFigure {
  figure: Figure;
  reigning: boolean;
}

/** Alive (or reigning) at t: the same rule as the Chronicle's People tab. */
export function aliveAt(f: Figure, t: TimePoint): boolean {
  const life = lifeRange(f);
  const now = yearsAgoOf(t);
  return (life !== null && life[0] >= now && now >= life[1]) || reigningAt(f, t);
}

/**
 * Figures alive or reigning at t, filtered, most relevant first:
 * 1. in Islamic focus, caliphs and Muslim rulers; in Prophets focus, prophets;
 * 2. reigning at t;
 * 3. more Wikidata sitelinks (coverage across Wikipedias; unknown last);
 * 4. name.
 */
export function keyFigures(
  figures: readonly Figure[],
  t: TimePoint,
  opts: { focus?: FocusMode; filter?: FigureFilter } = {},
): KeyFigure[] {
  const filter = opts.filter ?? 'all';
  const first = (f: Figure) =>
    opts.focus === 'islam' ? isMuslimRuler(f) : opts.focus === 'prophets' && f.kind === 'prophet';
  return figures
    .filter((f) => matchesFilter(f, filter) && aliveAt(f, t))
    .map((figure) => ({ figure, reigning: reigningAt(figure, t) }))
    .sort(
      (a, z) =>
        Number(first(z.figure)) - Number(first(a.figure)) ||
        Number(z.reigning) - Number(a.reigning) ||
        (z.figure.sitelinks?.count ?? -1) - (a.figure.sitelinks?.count ?? -1) ||
        a.figure.name.en.localeCompare(z.figure.name.en),
    );
}

/**
 * The polity a figure stands for at `year`: the reign in force, else the nearest reign,
 * else the first polity linked to them; null if none.
 */
export function figurePolityAt(f: Figure, year: number | null): string | null {
  if (f.reigns.length) {
    if (year === null) return f.reigns[0]!.polity_id;
    const now = f.reigns.find((r) => r.valid.start <= year && year <= r.valid.end);
    if (now) return now.polity_id;
    const dist = (r: Figure['reigns'][number]) =>
      Math.min(Math.abs(r.valid.start - year), Math.abs(r.valid.end - year));
    return [...f.reigns].sort((a, z) => dist(a) - dist(z))[0]!.polity_id;
  }
  return f.polity_ids[0] ?? null;
}

/* ---------------- timeline lanes ---------------- */

export interface LaneItem {
  /** Figure id; ruler items with several reigns get one item per reign. */
  id: string;
  figureId: string;
  /** Calendar years (no year 0); start ≤ end. */
  start: number;
  end: number;
  /** Filled when the dates are historical, hollow only when the figure's `dating` is 'traditional'. */
  attested: boolean;
  /** Rulers: the polity of the reign. */
  polityId?: string;
}

/** Prophets with at least one dated year; the undated are counted, never placed by guess. */
export function prophetLane(figures: readonly Figure[]): { items: LaneItem[]; undated: number } {
  const prophets = figures.filter((f) => f.kind === 'prophet');
  const items: LaneItem[] = [];
  for (const f of prophets) {
    const b = f.born && 'year' in f.born ? f.born.year : null;
    const d = f.died && 'year' in f.died ? f.died.year : null;
    if (b === null && d === null) continue;
    items.push({
      id: f.id,
      figureId: f.id,
      start: b ?? d!,
      end: d ?? b!,
      attested: f.dating !== 'traditional',
    });
  }
  return {
    items: items.sort((a, z) => a.start - z.start),
    undated: prophets.length - items.length,
  };
}

/**
 * Reign bars: the selected polity's rulers; with no polity, Muslim rulers in Islamic focus,
 * otherwise every ruler with a dated reign.
 */
export function rulerLane(
  figures: readonly Figure[],
  opts: { polity?: string | null; focus?: FocusMode } = {},
): LaneItem[] {
  const items: LaneItem[] = [];
  for (const f of figures) {
    if (f.kind !== 'ruler' && !f.reigns.length) continue;
    if (!opts.polity && opts.focus === 'islam' && !isMuslimRuler(f)) continue;
    for (const r of f.reigns) {
      if (opts.polity && r.polity_id !== opts.polity) continue;
      items.push({
        id: `${f.id}@${r.polity_id}@${r.valid.start}`,
        figureId: f.id,
        start: r.valid.start,
        end: r.valid.end,
        attested: f.dating !== 'traditional',
        polityId: r.polity_id,
      });
    }
  }
  return items.sort((a, z) => a.start - z.start || a.end - z.end);
}

export interface Placed {
  row: number;
  /** False when no row has room for the label: the mark is still drawn and focusable. */
  label: boolean;
}

/**
 * Stacks lane items on up to `rows` rows. Each row has a text line (labels) over a mark line
 * (dots and bars), so a label can only collide with another label. Positions are px from the
 * inline start; a label starts at x0 and runs `labelWidth`.
 * Greedy by x0: the first row with room for the label and the mark; failing that, the first
 * row with room for the mark alone (no label; the mark stays focusable and named); failing
 * that, the row whose marks end first.
 */
export function stackLabels(
  items: readonly { id: string; x0: number; x1: number; labelWidth: number }[],
  rows = 3,
  gap = 6,
): Map<string, Placed> {
  const out = new Map<string, Placed>();
  const labelEnds = Array.from({ length: rows }, () => -Infinity);
  const markEnds = Array.from({ length: rows }, () => -Infinity);
  for (const it of [...items].sort((a, z) => a.x0 - z.x0)) {
    const r = labelEnds.findIndex((e, i) => e + gap <= it.x0 && markEnds[i]! + gap <= it.x0);
    if (r >= 0) {
      out.set(it.id, { row: r, label: true });
      labelEnds[r] = it.x0 + it.labelWidth;
      markEnds[r] = it.x1;
      continue;
    }
    let m = markEnds.findIndex((e) => e + gap <= it.x0);
    if (m < 0) m = markEnds.indexOf(Math.min(...markEnds));
    out.set(it.id, { row: m, label: false });
    markEnds[m] = Math.max(markEnds[m]!, it.x1);
  }
  return out;
}
