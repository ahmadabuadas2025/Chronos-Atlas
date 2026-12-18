import { isValidTimePoint, type TimePoint } from '@/lib/time/types';

export const focusModes = ['all', 'islam', 'prophets'] as const;
export type FocusMode = (typeof focusModes)[number];

export interface UrlState {
  time: TimePoint;
  focus: FocusMode;
  /** Selected polity (`p` param), a slug; absent when nothing is selected. */
  polity?: string;
}

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export function parsePolity(raw: string | null | undefined): string | null {
  return raw && raw.length <= 120 && SLUG_RE.test(raw) ? raw : null;
}

export const DEFAULT_TIME: TimePoint = { kind: 'year', year: 1000 };
export const DEFAULT_STATE: UrlState = { time: DEFAULT_TIME, focus: 'all' };

/** Deep-time units for the `t` param. */
const UNITS = [
  { suffix: 'Ga', size: 1e9 },
  { suffix: 'Ma', size: 1e6 },
  { suffix: 'ka', size: 1e3 },
] as const;

const YEAR_RE = /^-?[1-9]\d*$/;
const AGO_RE = /^-((?:0|[1-9]\d*)(?:\.\d+)?)(Ga|Ma|ka)$/;

/**
 * `t` encoding:
 *   "632"     -> 632 CE           (integer calendar year; negative = BCE; no year 0)
 *   "-500"    -> 500 BCE
 *   "-66Ma"   -> 66 million years ago
 *   "-300ka"  -> 300,000 years ago
 *   "-13.8Ga" -> 13.8 billion years ago
 * Returns null for anything invalid or out of range.
 */
export function parseTime(raw: string | null | undefined): TimePoint | null {
  if (!raw) return null;
  const s = raw.trim();
  let t: TimePoint | null = null;

  const ago = AGO_RE.exec(s);
  if (ago) {
    const unit = UNITS.find((u) => u.suffix === ago[2]);
    if (unit) t = { kind: 'ago', yearsAgo: Math.round(Number(ago[1]) * unit.size) };
  } else if (YEAR_RE.test(s)) {
    t = { kind: 'year', year: Number(s) };
  }
  return t && isValidTimePoint(t) ? t : null;
}

export function serializeTime(t: TimePoint): string {
  if (t.kind === 'year') return String(t.year);
  const yearsAgo = Math.round(t.yearsAgo);
  const unit = UNITS.find((u) => yearsAgo >= u.size) ?? UNITS[2];
  // toPrecision trims float noise (e.g. 4.539999999 -> 4.54); integers stay exact up to 15 digits.
  const value = Number((yearsAgo / unit.size).toPrecision(15));
  return `-${value}${unit.suffix}`;
}

export function parseFocus(raw: string | null | undefined): FocusMode | null {
  return focusModes.find((f) => f === raw) ?? null;
}

export function parseUrlState(params: URLSearchParams): UrlState {
  const polity = parsePolity(params.get('p'));
  return {
    time: parseTime(params.get('t')) ?? DEFAULT_STATE.time,
    focus: parseFocus(params.get('focus')) ?? DEFAULT_STATE.focus,
    ...(polity ? { polity } : {}),
  };
}

/** Next.js `searchParams` record -> URLSearchParams (first value wins for repeated keys). */
export function toSearchParams(
  record: Record<string, string | string[] | undefined>,
): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(record)) {
    const v = Array.isArray(value) ? value[0] : value;
    if (v !== undefined) params.set(key, v);
  }
  return params;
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
  if (state.polity) params.set('p', state.polity);
  else params.delete('p');
  return params.toString();
}
