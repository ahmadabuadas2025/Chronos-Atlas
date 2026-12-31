import { createStore } from 'zustand/vanilla';
import { timePointsEqual, type TimePoint } from '@/lib/time/types';
import type { MapView } from '@/lib/map/view';
import type { FocusMode, UrlState } from '@/lib/url/state';
import {
  HISTORY_LIMIT,
  isEventLike,
  isPerson,
  type SelectOptions,
  type Selection,
  type SelectionKind,
} from './selection';

export interface AtlasState extends Omit<UrlState, 'polity'> {
  /** Selected polity id, or null. */
  polity: string | null;
  setTime: (time: TimePoint) => void;
  setFocus: (focus: FocusMode) => void;
  setPolity: (polity: string | null) => void;
  /** What the world map shows (not in the URL). */
  mapView: MapView | null;
  setMapView: (view: MapView) => void;
  /** The polity under the pointer on the map (the civilizations lane highlights its band). */
  hoverPolity: string | null;
  setHoverPolity: (polity: string | null) => void;
  /** The one selection (lib/store/selection.ts); null = the year overview. */
  selected: Selection | null;
  /** Bumped on every change of `selected` (null included), so views reset their tab. */
  selSeq: number;
  /** Earlier selections, newest last (Back). */
  history: Selection[];
  select: (kind: SelectionKind, id: string, opts?: SelectOptions) => void;
  /** Back to the previous selection, or to the overview when there is none. */
  back: () => void;
  /** Click on empty map: no selection, the year overview (Back returns to what it was). */
  clearSelection: () => void;
  /** Open a person (a figure, or a prophet) in the Chronicle. */
  openFigure: (id: string, opts?: SelectOptions & { prophet?: boolean }) => void;
  /** The event open in the Chronicle (the map outlines its region): derived from `selected`. */
  selectedEvent: string | null;
  /** `focus: false` (story mode): show the event without moving keyboard focus there. */
  openEvent: (id: string, opts?: SelectOptions & { deep?: boolean }) => void;
  closeEvent: () => void;
  /** The timeline is playing (Play button): time advances one step at a time. */
  playing: boolean;
  setPlaying: (playing: boolean) => void;
  /** Story mode (phase 12): which story and step is open, or null. Not in the URL. */
  story: { id: string; step: number } | null;
  setStory: (story: { id: string; step: number } | null) => void;
  /** Where the map camera should fly (seq changes on every request). */
  camera: CameraRequest | null;
  flyTo: (lon: number, lat: number) => void;
  /** Fit a region, [west, south, east, north]. */
  fitBounds: (bbox: Bbox) => void;
  /** Replace URL-backed state, without notifying subscribers if nothing changed. */
  hydrate: (state: UrlState) => void;
}

export type Bbox = readonly [number, number, number, number];
export type CameraRequest =
  | { kind: 'point'; lon: number; lat: number; seq: number }
  | { kind: 'bounds'; bbox: Bbox; seq: number };

export type AtlasStore = ReturnType<typeof createAtlasStore>;

/**
 * One store per request/page tree (never a module singleton), seeded from the URL
 * on the server so the first paint already shows the right moment.
 */
export function createAtlasStore(initial: UrlState) {
  return createStore<AtlasState>()((set, get) => {
    const apply = (next: Selection | null, history: Selection[]) =>
      set({
        selected: next,
        selSeq: get().selSeq + 1,
        history,
        polity: next ? next.polity : null,
        selectedEvent: next && isEventLike(next) ? next.id : null,
      });
    const select = (kind: SelectionKind, id: string, opts: SelectOptions = {}) => {
      const s = get();
      const polity =
        opts.polity !== undefined
          ? opts.polity
          : kind === 'polity'
            ? id
            : isPerson({ kind })
              ? s.polity
              : null;
      const next: Selection = {
        kind,
        id,
        seq: s.selSeq + 1,
        polity,
        ...(opts.from ? { from: opts.from } : {}),
        ...(opts.focus !== undefined ? { focus: opts.focus } : {}),
        ...(opts.detail ? { detail: opts.detail } : {}),
        ...(opts.linked?.length ? { linked: opts.linked } : {}),
      };
      const cur = s.selected;
      const history =
        cur && !(cur.kind === kind && cur.id === id)
          ? [...s.history, cur].slice(-HISTORY_LIMIT)
          : s.history;
      apply(next, history);
    };
    const initialSel: Selection | null = initial.polity
      ? { kind: 'polity', id: initial.polity, seq: 0, polity: initial.polity }
      : null;
    return {
      time: initial.time,
      focus: initial.focus,
      polity: initial.polity ?? null,
      mapView: null,
      setMapView: (mapView) => set({ mapView }),
      hoverPolity: null,
      setHoverPolity: (hoverPolity) => {
        if (get().hoverPolity !== hoverPolity) set({ hoverPolity });
      },
      selected: initialSel,
      selSeq: 0,
      history: [],
      select,
      back: () => {
        const h = get().history;
        if (!h.length) {
          if (get().selected) apply(null, []);
          return;
        }
        const prev = h[h.length - 1]!;
        apply({ ...prev, seq: get().selSeq + 1, focus: true }, h.slice(0, -1));
      },
      clearSelection: () => {
        const cur = get().selected;
        if (!cur) return;
        apply(null, [...get().history, cur].slice(-HISTORY_LIMIT));
      },
      openFigure: (id, opts = {}) => select(opts.prophet ? 'prophet' : 'figure', id, opts),
      selectedEvent: null,
      openEvent: (id, opts = {}) => select(opts.deep ? 'deepMarker' : 'event', id, opts),
      closeEvent: () => {
        if (isEventLike(get().selected)) get().back();
      },
      playing: false,
      setPlaying: (playing) => {
        if (get().playing !== playing) set({ playing });
      },
      story: null,
      setStory: (story) => {
        const s = get().story;
        if (s?.id !== story?.id || s?.step !== story?.step) set({ story });
      },
      camera: null,
      flyTo: (lon, lat) =>
        set({ camera: { kind: 'point', lon, lat, seq: (get().camera?.seq ?? 0) + 1 } }),
      fitBounds: (bbox) =>
        set({ camera: { kind: 'bounds', bbox, seq: (get().camera?.seq ?? 0) + 1 } }),
      setTime: (time) => {
        if (!timePointsEqual(get().time, time)) set({ time });
      },
      setFocus: (focus) => {
        if (get().focus !== focus) set({ focus });
      },
      /** The polity outlined on the map: a polity selection (or none). */
      setPolity: (polity) => {
        if (get().polity === polity) return;
        if (polity) select('polity', polity);
        else if (get().selected?.kind === 'polity') get().clearSelection();
        else set({ polity: null });
      },
      hydrate: ({ time, focus, polity = undefined }) => {
        const s = get();
        const p = polity ?? null;
        if (timePointsEqual(s.time, time) && s.focus === focus && s.polity === p) return;
        set({ time, focus });
        // Browser Back/Forward changed the URL's polity: that is the selection now.
        if (s.polity !== p) {
          if (p) select('polity', p);
          else
            apply(null, s.selected ? [...s.history, s.selected].slice(-HISTORY_LIMIT) : s.history);
        }
      },
    };
  });
}

export function selectUrlState(s: AtlasState): UrlState {
  return { time: s.time, focus: s.focus, ...(s.polity ? { polity: s.polity } : {}) };
}
