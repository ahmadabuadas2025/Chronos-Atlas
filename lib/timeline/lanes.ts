/**
 * Which timeline lanes are open. Shared by the server layout (reads the cookie, so the first
 * paint has the viewer's layout) and the client setting; no React here.
 *
 * Cookie `chronos-lanes`: `v2:` then the open lanes in canonical order, comma-separated, or
 * `none`. No cookie (or an unreadable one) = the default: Eras, Civilizations, Events and
 * Prophets open. A cookie from before the Events lane (no `v2:`) keeps its choices and opens
 * Events, the new default.
 */
export const LANES_COOKIE = 'chronos-lanes';

/** The lanes a viewer can collapse, in the order they sit on the timeline. */
export const COLLAPSIBLE_LANES = [
  'eras',
  'civilizations',
  'events',
  'markers',
  'prophets',
  'rulers',
] as const;
export type LaneId = (typeof COLLAPSIBLE_LANES)[number];

export const DEFAULT_OPEN_LANES: readonly LaneId[] = [
  'eras',
  'civilizations',
  'events',
  'prophets',
];
/** `:` and not `;`: a semicolon ends a cookie's value, so browsers kept only "v2". */
const V2 = 'v2:';

const isLane = (s: string): s is LaneId => (COLLAPSIBLE_LANES as readonly string[]).includes(s);

/** The open lanes a cookie value asks for, in canonical order. */
export function openLanesFrom(value: string | undefined | null): LaneId[] {
  if (value === undefined || value === null) return [...DEFAULT_OPEN_LANES];
  let v = decodeURIComponent(value).trim();
  const legacy = !v.startsWith(V2);
  if (!legacy) v = v.slice(V2.length);
  if (v === 'none') return legacy ? ['events'] : [];
  const asked = v.split(',').map((s) => s.trim());
  // Nothing recognisable (e.g. a hand-edited cookie): fall back to the default.
  if (!asked.some(isLane)) return [...DEFAULT_OPEN_LANES];
  if (legacy) asked.push('events');
  return COLLAPSIBLE_LANES.filter((id) => asked.includes(id));
}

/** The cookie value for a set of open lanes. */
export function lanesCookieValue(open: Iterable<LaneId>): string {
  const set = new Set(open);
  const list = COLLAPSIBLE_LANES.filter((id) => set.has(id));
  return V2 + (list.length ? list.join(',') : 'none');
}

/**
 * Continent rows of the civilizations overview lane (lib/data/schema.ts `continents`), each
 * collapsible on its own. Cookie `chronos-civ-rows`: the closed ones, comma-separated, or
 * `none` (the default: all six open).
 */
export const CIV_ROWS_COOKIE = 'chronos-civ-rows';
export const CIV_ROW_IDS = [
  'asia',
  'west-asia',
  'africa',
  'europe',
  'americas',
  'oceania',
] as const;
export type CivRowId = (typeof CIV_ROW_IDS)[number];

export function closedCivRowsFrom(value: string | undefined | null): CivRowId[] {
  if (!value) return [];
  const asked = decodeURIComponent(value)
    .split(',')
    .map((s) => s.trim());
  return CIV_ROW_IDS.filter((id) => asked.includes(id));
}

export function civRowsCookieValue(closed: Iterable<CivRowId>): string {
  const set = new Set(closed);
  const list = CIV_ROW_IDS.filter((id) => set.has(id));
  return list.length ? list.join(',') : 'none';
}

/** Band rows per open continent row (overflow becomes "+N"). */
export const CIV_SUB_ROWS = 2;
/** One band row (LANE_ROW, 24 px). */
const BAND_ROW_REM = 1.5;
/** The lane's header row (its name, the whole lane's toggle): 28 px, room for the Arabic name. */
export const CIV_HEADER = '1.75rem';
/** Height of one continent row: two band rows open, the thin collapsed row closed. */
export const civRowHeight = (open: boolean) =>
  open ? `${CIV_SUB_ROWS * BAND_ROW_REM}rem` : '1.75rem';

/** Row heights of the timeline grid (label column and plot share them). */
export const ROW_HEIGHTS = {
  axis: '3rem',
  eras: '2rem',
  /** Unused when open: the height comes from the continent rows (civilizationsHeight). */
  civilizations: '4.5rem',
  markers: '2.75rem',
  /** Three rows of 24 px (EVENT_ROWS × EVENT_ROW). */
  events: '4.5rem',
  prophets: '4.5rem',
  rulers: '4.5rem',
  periods: '4.5rem',
  islamicEras: '6rem',
  scenes: '2.25rem',
} as const;
/** A collapsed lane keeps one 28 px row: room for its name in Arabic (15 px Amiri at line-height 1.8 = 27 px), and a full-size target (WCAG 2.5.8). */
export const COLLAPSED_ROW = '1.75rem';

/**
 * `grid-template-rows` for the timeline. Order: axis, eras, civilizations, events, deep-time markers,
 * prophets, rulers, then the country's periods, the Islamic eras and the scene stages when shown.
 */
/** The open civilizations lane: its header plus each continent row. */
export function civilizationsHeight(closed: ReadonlySet<CivRowId>): string {
  return `calc(${[CIV_HEADER, ...CIV_ROW_IDS.map((c) => civRowHeight(!closed.has(c)))].join(' + ')})`;
}

export function timelineRows(
  open: ReadonlySet<LaneId>,
  opts: { country: boolean; islam: boolean; scenes: boolean; civClosed?: ReadonlySet<CivRowId> },
): string {
  const lane = (id: LaneId) => (open.has(id) ? ROW_HEIGHTS[id] : COLLAPSED_ROW);
  const rows: string[] = [
    ROW_HEIGHTS.axis,
    lane('eras'),
    open.has('civilizations') ? civilizationsHeight(opts.civClosed ?? new Set()) : COLLAPSED_ROW,
    lane('events'),
    lane('markers'),
    lane('prophets'),
    lane('rulers'),
  ];
  if (opts.country) rows.push(ROW_HEIGHTS.periods);
  if (opts.islam) rows.push(ROW_HEIGHTS.islamicEras);
  if (opts.scenes) rows.push(ROW_HEIGHTS.scenes);
  return rows.join(' ');
}
