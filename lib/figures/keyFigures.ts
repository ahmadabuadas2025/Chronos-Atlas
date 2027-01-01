/**
 * Key figures: who the panel lists at a moment and in what order, which polity a figure
 * belongs to then, and the Prophets / Rulers timeline lanes (items and non-overlapping label
 * rows). Pure and client-safe (type imports only).
 */
import { lifeRange, reigningAt, yearsAgoOf, type SacredRef } from '@/lib/chronicle/select';
import type { Figure } from '@/lib/data/schema';
import { EARLY_MIN_YEAR, MIN_YEAR, PRESENT_YEAR, type TimePoint } from '@/lib/time/types';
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
  /** Prophets: how the item is dated (prophetLane). */
  tier?: ProphetTier;
  /** Traditional range: the midpoint, where the hollow dot sits. */
  mid?: number;
  /** Order only: the band it is placed in. */
  band?: string;
}

/**
 * Prophets lane, three tiers, never presented as historical fact:
 * - historical (`born`/`died`, Muhammad ﷺ): a line with filled dots;
 * - traditional (`dating_range` from cited sources): a faint band with a hollow dot at its
 *   midpoint (`mid`);
 * - first (the first prophet in the order, Ādam, when undated): first human in Islamic belief,
 *   no date in scripture. Placed at the start of the human record on the timeline, before every
 *   culture, state and settlement drawn (`firstProphetYear(earliest)`, in the deep-time zone
 *   when the earliest band is there), with a dashed "undated" stretch (band kind 'first') to
 *   the next prophet placed in the order (Idrīs or Nūḥ). The position is not a date and
 *   choosing him never moves time;
 * - order only (`dating: 'unknown'`): no date in any source. Placed evenly, in Ibn Kathīr's
 *   order (the sacred sequence), inside a labelled band: before the first dated prophet the
 *   band runs from 5000 BCE to that prophet's range ("Before Ibrāhīm"); later, from the
 *   midpoint of the dated prophet before to the earliest midpoint of a dated prophet after it
 *   in the order. The position shows order only.
 * Only prophets the Qur'an names (sacred entries with basis 'quran') are placed by order.
 */
export type ProphetTier = 'historical' | 'traditional' | 'first' | 'order';

/** Where the first prophet (Ādam) sits without other bands: before any early culture's start. */
export const FIRST_PROPHET_YEAR = EARLY_MIN_YEAR - 1;

/**
 * Ādam's place on the lane, given the calendar year the earliest drawn band starts (cultures
 * and civilizations, e.g. Aboriginal Australian peoples 65,000 years ago): a quarter further
 * back in years ago, rounded to a thousand years, so he stands clear of it on the log scale.
 * Never after FIRST_PROPHET_YEAR. Not a date: a position before the human record.
 */
export function firstProphetYear(earliest?: number | null): number {
  if (earliest === undefined || earliest === null || earliest > FIRST_PROPHET_YEAR)
    return FIRST_PROPHET_YEAR;
  const ago = PRESENT_YEAR - earliest - 1;
  const back = Math.ceil((ago * 1.25) / 1000) * 1000;
  return PRESENT_YEAR - back - 1;
}

export interface OrderBand {
  id: string;
  start: number;
  end: number;
  /**
   * 'before-first': before the first dated prophet (Ibrāhīm); 'between': any other run;
   * 'first': Ādam's undated stretch, from his mark to the next prophet placed.
   */
  kind: 'before-first' | 'between' | 'first';
  members: string[];
}

export function prophetLane(
  figures: readonly Figure[],
  sacred: readonly SacredRef[] = [],
  /** Calendar year the earliest drawn culture or civilization band starts. */
  earliest?: number | null,
): { items: LaneItem[]; undated: number; bands: OrderBand[] } {
  const adamYear = firstProphetYear(earliest);
  const prophets = figures.filter((f) => f.kind === 'prophet');
  const items = new Map<string, LaneItem>();
  for (const f of prophets) {
    const b = f.born && 'year' in f.born ? f.born.year : null;
    const d = f.died && 'year' in f.died ? f.died.year : null;
    if (b !== null || d !== null) {
      items.set(f.id, {
        id: f.id,
        figureId: f.id,
        start: b ?? d!,
        end: d ?? b!,
        attested: f.dating !== 'traditional',
        tier: 'historical',
      });
    } else if (f.dating === 'traditional' && f.dating_range) {
      const r = f.dating_range;
      items.set(f.id, {
        id: f.id,
        figureId: f.id,
        start: r.start,
        end: r.end,
        attested: false,
        tier: 'traditional',
        mid: nonZero(Math.round((r.start + r.end) / 2)),
      });
    }
  }

  // Order only: runs of undated prophets in the sacred order, between dated anchors.
  const byId = new Map(prophets.map((f) => [f.id, f]));
  const order = [...sacred]
    .filter((e) => e.basis === 'quran' && byId.has(e.figure_id))
    .sort((a, z) => a.order - z.order)
    .map((e) => e.figure_id);
  const anchor = (id: string) => {
    const it = items.get(id);
    return it ? (it.mid ?? it.start) : null;
  };
  const bands: OrderBand[] = [];
  const placed: LaneItem[] = [];
  // The first in the order (Ādam), when undated, opens the lane before every culture.
  const firstId = order[0];
  const hasFirst =
    firstId !== undefined && !items.has(firstId) && byId.get(firstId)?.dating === 'unknown';
  if (hasFirst)
    placed.push({
      id: firstId,
      figureId: firstId,
      start: adamYear,
      end: adamYear,
      attested: false,
      tier: 'first',
    });
  for (let i = hasFirst ? 1 : 0; i < order.length;) {
    if (items.has(order[i]!) || byId.get(order[i]!)?.dating !== 'unknown') {
      i++;
      continue;
    }
    let j = i;
    while (j < order.length && !items.has(order[j]!) && byId.get(order[j]!)?.dating === 'unknown')
      j++;
    const run = order.slice(i, j);
    const prev =
      [...order.slice(hasFirst ? 1 : 0, i)]
        .reverse()
        .map(anchor)
        .find((x) => x !== null) ?? null;
    const nextId = order.slice(j).find((id) => items.has(id));
    const next = nextId ? items.get(nextId)! : null;
    const start = prev ?? MIN_YEAR;
    // Ibn Kathīr's order is not strictly chronological (Yūnus before Mūsā): the band ends at
    // the earliest later-ordered prophet who comes after its start.
    const later = order
      .slice(j)
      .map(anchor)
      .filter((x): x is number => x !== null && (prev === null || x > prev));
    const end = prev === null ? (next?.start ?? null) : later.length ? Math.min(...later) : null;
    if (end !== null && end - start > run.length + 1) {
      const id = `order-${run[0]}`;
      bands.push({
        id,
        start,
        end,
        kind: prev === null ? 'before-first' : 'between',
        members: run,
      });
      run.forEach((fid, k) => {
        const y = nonZero(Math.round(start + ((k + 0.5) * (end - start)) / run.length));
        placed.push({
          id: fid,
          figureId: fid,
          start: y,
          end: y,
          attested: false,
          tier: 'order',
          band: id,
        });
      });
    }
    i = j;
  }

  // Ādam's undated stretch: dashed, from his mark to the next prophet placed in the order.
  if (hasFirst) {
    const next = order
      .slice(1)
      .map((id) => placed.find((x) => x.figureId === id) ?? items.get(id))
      .find((x) => x !== undefined);
    const end = next ? (next.mid ?? next.start) : null;
    if (end !== null && end > adamYear)
      bands.unshift({
        id: `first-${firstId}`,
        start: adamYear,
        end,
        kind: 'first',
        members: [firstId],
      });
  }

  const all = [...items.values(), ...placed];
  return {
    // Ties (the same midpoint) keep Ibn Kathīr's order.
    items: all.sort(
      (a, z) =>
        (a.mid ?? a.start) - (z.mid ?? z.start) ||
        rank(order, a.figureId) - rank(order, z.figureId),
    ),
    undated: prophets.length - all.length,
    bands,
  };
}

const nonZero = (y: number) => (y === 0 ? 1 : y);
const rank = (order: string[], id: string) => {
  const i = order.indexOf(id);
  return i < 0 ? order.length : i;
};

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
