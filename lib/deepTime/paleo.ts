/**
 * Scene C (the changing Earth): which paleogeography snapshot(s) to show, the sea level of the
 * last ice age, the effects in force, and the handover to the map. Pure, tested.
 */
import { SCENE_END_YEARS_AGO } from './stages';

export interface PaleoManifest {
  version: string;
  model: { id: string; dir: string; times: number[]; size: [number, number]; source_id: string };
  shelf: { file: string; source_id: string; zero: number };
  /** [ka, metres relative to today, low 95%, high 95%] every 1,000 years. */
  sea_level: { source_id: string; rows: [number, number, number, number][] };
  sites: { id: string; ma: number; today: LonLat; then: LonLat }[];
}
export interface LonLat {
  lon: number;
  lat: number;
}

/**
 * The two snapshots around `yearsAgo` (times in Ma, oldest first) and how far from the older
 * to the younger (0 … 1, linear in time). Null before the model's earliest time (no
 * continent shapes known). At or after the youngest snapshot: that one alone.
 */
export function snapshotPair(
  times: readonly number[],
  yearsAgo: number,
): { older: number; younger: number; mix: number } | null {
  if (!times.length) return null;
  const ma = yearsAgo / 1e6;
  if (ma > times[0]!) return null;
  for (let i = 0; i < times.length - 1; i++) {
    const a = times[i]!;
    const b = times[i + 1]!;
    if (ma <= a && ma >= b) return { older: a, younger: b, mix: a === b ? 0 : (a - ma) / (a - b) };
  }
  const last = times[times.length - 1]!;
  return { older: last, younger: last, mix: 0 };
}

/**
 * Sea level at `yearsAgo` from the stack (one value per 1,000 years): the row at or before
 * the moment (never interpolated), null outside the record.
 */
export function seaLevelAt(
  rows: readonly [number, number, number, number][],
  yearsAgo: number,
): { ka: number; m: number; low: number; high: number } | null {
  if (!rows.length) return null;
  const ka = Math.ceil(yearsAgo / 1000 - 1e-9);
  const r = rows.find((x) => x[0] === ka);
  return r ? { ka: r[0], m: r[1], low: r[2], high: r[3] } : null;
}

export interface EffectLike {
  id: string;
  kind: 'oxygen' | 'snowball' | 'extinction' | 'impact' | 'site' | 'route' | 'region';
  start: number;
  end: number | null;
}

/** How long (as a share of its years ago) an extinction's dimming or an impact's mark lasts. */
export const BRIEF = 0.1;

/** Is the effect in force at `yearsAgo`? */
export function effectActive(e: EffectLike, yearsAgo: number): boolean {
  if (yearsAgo > e.start) return false;
  if (e.end !== null) return yearsAgo >= e.end;
  if (e.kind === 'extinction' || e.kind === 'impact') return yearsAgo >= e.start * (1 - BRIEF);
  return true;
}

/** 0 … 1 through a span effect (oxygen, snowball), by time. */
export function effectProgress(e: EffectLike, yearsAgo: number): number {
  if (yearsAgo >= e.start) return 0;
  const end = e.end ?? e.start * (1 - BRIEF);
  if (yearsAgo <= end) return 1;
  return (e.start - yearsAgo) / (e.start - end);
}

/** How dark the globe is from extinctions now: strongest at the date, gone after BRIEF. */
export function dimAt(effects: readonly EffectLike[], yearsAgo: number): number {
  let d = 0;
  for (const e of effects)
    if (e.kind === 'extinction' && effectActive(e, yearsAgo))
      d = Math.max(d, 1 - effectProgress({ ...e, end: null }, yearsAgo));
  return d;
}

/** The handover to the map begins 2,000 years before 10,000 BCE. */
export const FLATTEN_YEARS = 2000;
/** 0 = a globe, 1 = flat in the map's projection (at 10,000 BCE). */
export function flatAt(yearsAgo: number): number {
  const d = yearsAgo - SCENE_END_YEARS_AGO;
  if (d >= FLATTEN_YEARS) return 0;
  if (d <= 0) return 1;
  return 1 - d / FLATTEN_YEARS;
}

/** Web Mercator y of a latitude (radians in, unitless out), clamped like the map. */
export function mercY(latRad: number): number {
  const c = Math.max(-1.4844, Math.min(1.4844, latRad));
  return Math.log(Math.tan(Math.PI / 4 + c / 2));
}
