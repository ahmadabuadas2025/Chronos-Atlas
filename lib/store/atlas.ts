import { createStore } from 'zustand/vanilla';
import { timePointsEqual, type TimePoint } from '@/lib/time/types';
import type { FocusMode, UrlState } from '@/lib/url/state';

export interface AtlasState extends UrlState {
  setTime: (time: TimePoint) => void;
  setFocus: (focus: FocusMode) => void;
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
    setTime: (time) => {
      if (!timePointsEqual(get().time, time)) set({ time });
    },
    setFocus: (focus) => {
      if (get().focus !== focus) set({ focus });
    },
    hydrate: ({ time, focus }) => {
      const s = get();
      if (timePointsEqual(s.time, time) && s.focus === focus) return;
      set({ time, focus });
    },
  }));
}

export function selectUrlState(s: AtlasState): UrlState {
  return { time: s.time, focus: s.focus };
}
