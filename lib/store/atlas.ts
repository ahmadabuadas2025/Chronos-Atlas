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
  /** `focus: false` (story mode): show the event without moving keyboard focus there. */
  eventRequest: { id: string; seq: number; focus?: boolean } | null;
  /** The event open in the Chronicle (the map outlines its region), until closed. */
  selectedEvent: string | null;
  openEvent: (id: string, opts?: { focus?: boolean }) => void;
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
  return createStore<AtlasState>()((set, get) => ({
    time: initial.time,
    focus: initial.focus,
    polity: initial.polity ?? null,
    mapView: null,
    setMapView: (mapView) => set({ mapView }),
    figureRequest: null,
    openFigure: (id) => set({ figureRequest: { id, seq: (get().figureRequest?.seq ?? 0) + 1 } }),
    eventRequest: null,
    selectedEvent: null,
    openEvent: (id, opts) =>
      set({
        eventRequest: { id, seq: (get().eventRequest?.seq ?? 0) + 1, focus: opts?.focus ?? true },
        selectedEvent: id,
      }),
    closeEvent: () => {
      if (get().selectedEvent !== null) set({ selectedEvent: null });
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
