import { create } from 'zustand';
import { timePointsEqual, type TimePoint } from '@/lib/time/types';
import { DEFAULT_STATE, type FocusMode, type UrlState } from '@/lib/url/state';

interface AtlasState extends UrlState {
  setTime: (time: TimePoint) => void;
  setFocus: (focus: FocusMode) => void;
  /** Replace URL-backed state, without notifying subscribers if nothing changed. */
  hydrate: (state: UrlState) => void;
}

export const useAtlasStore = create<AtlasState>()((set, get) => ({
  ...DEFAULT_STATE,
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

export function selectUrlState(s: AtlasState): UrlState {
  return { time: s.time, focus: s.focus };
}
