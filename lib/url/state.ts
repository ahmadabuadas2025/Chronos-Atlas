import { isValidTimePoint, type TimePoint } from '@/lib/time/types';

export const focusModes = ['all', 'islam', 'prophets'] as const;
export type FocusMode = (typeof focusModes)[number];

export interface UrlState {
  time: TimePoint;
  focus: FocusMode;
}

export const DEFAULT_TIME: TimePoint = { kind: 'year', year: 1000 };
export const DEFAULT_STATE: UrlState = { time: DEFAULT_TIME, focus: 'all' };

/**
 * `t` encoding:
 *   "632"        -> 632 CE
 *   "-500"       -> 500 BCE
 *   "66000000ya" -> 66 million years ago
 */
export function parseTime(raw: string | null | undefined): TimePoint | null {
  if (!raw) return null;
  const s = raw.trim();
  let t: TimePoint | null = null;
  if (/^\d+ya$/.test(s)) {
    t = { kind: 'ago', yearsAgo: Number(s.slice(0, -2)) };
  } else if (/^-?\d+$/.test(s)) {
    t = { kind: 'year', year: Number(s) };
  }
  return t && isValidTimePoint(t) ? t : null;
}

export function serializeTime(t: TimePoint): string {
  return t.kind === 'year' ? String(t.year) : `${Math.round(t.yearsAgo)}ya`;
}

export function parseFocus(raw: string | null | undefined): FocusMode | null {
  return focusModes.find((f) => f === raw) ?? null;
}

export function parseUrlState(params: URLSearchParams): UrlState {
  return {
    time: parseTime(params.get('t')) ?? DEFAULT_STATE.time,
    focus: parseFocus(params.get('focus')) ?? DEFAULT_STATE.focus,
  };
}

/**
 * Writes state into a copy of `base`, keeping unrelated params.
 * Defaults are omitted to keep shared URLs short.
 */
export function serializeUrlState(state: UrlState, base?: URLSearchParams): string {
  const params = new URLSearchParams(base);
  const t = serializeTime(state.time);
  if (t === serializeTime(DEFAULT_STATE.time)) params.delete('t');
  else params.set('t', t);
  if (state.focus === DEFAULT_STATE.focus) params.delete('focus');
  else params.set('focus', state.focus);
  return params.toString();
}
