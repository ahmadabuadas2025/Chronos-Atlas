import type { Certainty } from '@/lib/design/labels';

/**
 * One selection for the whole page (owner, 2026-12-31): the last click anywhere (map, timeline
 * band, lane label, Key figures, Top events, search) replaces it, and the Chronicle and its tabs
 * are derived from it plus the time. Earlier, the Chronicle kept its own "open profile" state,
 * which a map click never cleared.
 */
export type SelectionKind =
  'polity' | 'city' | 'event' | 'figure' | 'prophet' | 'culture' | 'civilization' | 'deepMarker';

/** Where the click came from (Back returns focus there). */
export type SelectionFrom = 'map' | 'panel' | 'list' | 'lane' | 'top' | 'search' | 'story';

/** What the Chronicle shows for a selection that is not a record in its own bundle (a map place). */
export interface SelectionDetail {
  name: { en: string; ar: string | null };
  /** A message key under `chronicle.kinds` (e.g. `city`, `culture`). */
  kind: string;
  start?: number | null;
  end?: number | null;
  certainty?: Certainty;
  note?: { en: string; ar: string | null } | null;
  /** Further lines, already localized by the caller (`[en, ar]`). */
  lines?: [string, string][];
}

export interface Selection {
  kind: SelectionKind;
  id: string;
  /** Changes on every selection (also a repeated one), so views reset their tab. */
  seq: number;
  /** The polity outlined on the map with this selection (restored by Back). */
  polity: string | null;
  from?: SelectionFrom;
  /** false: show without moving keyboard focus (story mode). */
  focus?: boolean;
  detail?: SelectionDetail;
  /** Polities outlined together with it (a civilization's linked Cliopatria polities). */
  linked?: string[];
}

export interface SelectOptions {
  /** The polity to outline; default: the polity itself, the current one for a person, else none. */
  polity?: string | null;
  from?: SelectionFrom;
  focus?: boolean;
  detail?: SelectionDetail;
  linked?: string[];
}

/** The Back stack keeps this many steps. */
export const HISTORY_LIMIT = 30;

export const isPerson = (s: { kind: SelectionKind } | null | undefined) =>
  s?.kind === 'figure' || s?.kind === 'prophet';
export const isEventLike = (s: { kind: SelectionKind } | null | undefined) =>
  s?.kind === 'event' || s?.kind === 'deepMarker';
