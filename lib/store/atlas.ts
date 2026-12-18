import { createStore } from 'zustand/vanilla';
import { timePointsEqual, type TimePoint } from '@/lib/time/types';
import type { MapView } from '@/lib/map/view';
import type { FocusMode, UrlState } from '@/lib/url/state';

export interface AtlasState extends Omit<UrlState, 'polity'> {
  /** Selected polity id, or null. */
  polity: string | null;
  setTime: (time: TimePoint) => void;
  setFocus: (focus: FocusMode) => void;
  setPolity: (polity: string | null) => void;
  /** What the world map shows (not in the URL). */
  mapView: MapView | null;
  setMapView: (view: MapView) => void;
  /** A figure to open in the Chronicle (seq changes on every request, even for the same id). */
  figureRequest: { id: string; seq: number } | null;
  openFigure: (id: string) => void;
  /** An event to open in the Chronicle (seq changes on every request). */
  eventRequest: { id: string; seq: number } | null;
  openEvent: (id: string) => void;
  /** The timeline is playing (Play button): time advances one step at a time. */
  playing: boolean;
  setPlaying: (playing: boolean) => void;
  /** Where the map camera should fly (seq changes on every request). */
  camera: { lon: number; lat: number; seq: number } | null;
  flyTo: (lon: number, lat: number) => void;
  /** Replace URL-backed state, without notifying subscribers if nothing changed. */
  hydrate: (state: UrlState) => void;
}

export type AtlasStore = ReturnType<typeof createAtlasStore>;

/**
 * One store per request/page tree (never a module singleton), seeded from the URL
 * on the server so the first paint already shows the right moment.
 */
export function createAtlasStore(initial: UrlState) {
  return createStore<AtlasState>()((set, get) => ({
    time: initial.time,
    focus: initial.focus,
    polity: initial.polity ?? null,
    mapView: null,
    setMapView: (mapView) => set({ mapView }),
    figureRequest: null,
    openFigure: (id) => set({ figureRequest: { id, seq: (get().figureRequest?.seq ?? 0) + 1 } }),
    eventRequest: null,
    openEvent: (id) => set({ eventRequest: { id, seq: (get().eventRequest?.seq ?? 0) + 1 } }),
    playing: false,
    setPlaying: (playing) => {
      if (get().playing !== playing) set({ playing });
    },
    camera: null,
    flyTo: (lon, lat) => set({ camera: { lon, lat, seq: (get().camera?.seq ?? 0) + 1 } }),
    setTime: (time) => {
      if (!timePointsEqual(get().time, time)) set({ time });
    },
    setFocus: (focus) => {
      if (get().focus !== focus) set({ focus });
    },
    setPolity: (polity) => {
      if (get().polity !== polity) set({ polity });
    },
    hydrate: ({ time, focus, polity = undefined }) => {
      const s = get();
      const p = polity ?? null;
      if (timePointsEqual(s.time, time) && s.focus === focus && s.polity === p) return;
      set({ time, focus, polity: p });
    },
  }));
}

export function selectUrlState(s: AtlasState): UrlState {
  return { time: s.time, focus: s.focus, ...(s.polity ? { polity: s.polity } : {}) };
}
