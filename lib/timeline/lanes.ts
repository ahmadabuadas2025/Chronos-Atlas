/**
 * Which timeline lanes are open. Shared by the server layout (reads the cookie, so the first
 * paint has the viewer's layout) and the client setting; no React here.
 *
 * Cookie `chronos-lanes`: the open lanes in canonical order, comma-separated, or `none`.
 * No cookie (or an unreadable one) = the default: Eras, Civilizations and Prophets open.
 */
export const LANES_COOKIE = 'chronos-lanes';

/** The lanes a viewer can collapse, in the order they sit on the timeline. */
export const COLLAPSIBLE_LANES = [
  'eras',
  'civilizations',
  'markers',
  'prophets',
  'rulers',
] as const;
export type LaneId = (typeof COLLAPSIBLE_LANES)[number];

export const DEFAULT_OPEN_LANES: readonly LaneId[] = ['eras', 'civilizations', 'prophets'];

const isLane = (s: string): s is LaneId => (COLLAPSIBLE_LANES as readonly string[]).includes(s);

/** The open lanes a cookie value asks for, in canonical order. */
export function openLanesFrom(value: string | undefined | null): LaneId[] {
  if (value === undefined || value === null) return [...DEFAULT_OPEN_LANES];
  const v = decodeURIComponent(value).trim();
  if (v === 'none') return [];
  const asked = v.split(',').map((s) => s.trim());
  const open = COLLAPSIBLE_LANES.filter((id) => asked.includes(id));
  // Nothing recognisable (e.g. a hand-edited cookie): fall back to the default.
  if (!open.length && !asked.some(isLane)) return [...DEFAULT_OPEN_LANES];
  return open;
}

/** The cookie value for a set of open lanes. */
export function lanesCookieValue(open: Iterable<LaneId>): string {
  const set = new Set(open);
  const list = COLLAPSIBLE_LANES.filter((id) => set.has(id));
  return list.length ? list.join(',') : 'none';
}

/** Row heights of the timeline grid (label column and plot share them). */
export const ROW_HEIGHTS = {
  axis: '3rem',
  eras: '2rem',
  civilizations: '4.5rem',
  markers: '2.75rem',
  prophets: '4.5rem',
  rulers: '4.5rem',
  periods: '4.5rem',
  islamicEras: '6rem',
  scenes: '2.25rem',
} as const;
/** A collapsed lane keeps one 28 px row: room for its name in Arabic (15 px Amiri at line-height 1.8 = 27 px), and a full-size target (WCAG 2.5.8). */
export const COLLAPSED_ROW = '1.75rem';

/**
 * `grid-template-rows` for the timeline. Order: axis, eras, civilizations, deep-time markers,
 * prophets, rulers, then the country's periods, the Islamic eras and the scene stages when shown.
 */
export function timelineRows(
  open: ReadonlySet<LaneId>,
  opts: { country: boolean; islam: boolean; scenes: boolean },
): string {
  const lane = (id: LaneId) => (open.has(id) ? ROW_HEIGHTS[id] : COLLAPSED_ROW);
  const rows: string[] = [
    ROW_HEIGHTS.axis,
    lane('eras'),
    lane('civilizations'),
    lane('markers'),
    lane('prophets'),
    lane('rulers'),
  ];
  if (opts.country) rows.push(ROW_HEIGHTS.periods);
  if (opts.islam) rows.push(ROW_HEIGHTS.islamicEras);
  if (opts.scenes) rows.push(ROW_HEIGHTS.scenes);
  return rows.join(' ');
}
