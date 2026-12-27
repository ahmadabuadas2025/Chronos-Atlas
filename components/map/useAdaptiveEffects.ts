'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { FrameGovernor } from '@/lib/motion/adaptive';
import { useAtlasStoreApi } from '@/lib/store/provider';
import type { MapController } from './controller';

/** A time change this recent means the timeline is being dragged (or played). */
const ACTIVE_MS = 200;

/**
 * Adaptive quality for the live map (lib/motion/adaptive.ts): measures frames only while the
 * timeline plays or is dragged and, when they are slow, turns effects off one at a time
 * (travellers, then conquest waves, then morphing). `restore()` turns them all back on and
 * stops adapting for the rest of the visit (the user's choice wins).
 */
export function useAdaptiveEffects(
  ctl: RefObject<MapController | null>,
  live: boolean,
  motion: boolean,
) {
  const store = useAtlasStoreApi();
  const [level, setLevel] = useState(0);
  const [kept, setKept] = useState(false);
  const levelRef = useRef(0);
  levelRef.current = level;

  useEffect(() => {
    ctl.current?.setEffectsLevel(level);
  }, [ctl, level, live]);

  useEffect(() => {
    if (!live || !motion || kept) return;
    const g = new FrameGovernor();
    g.level = levelRef.current;
    let raf = 0;
    let last = 0;
    let lastChange = -Infinity;
    const active = () => store.getState().playing || performance.now() - lastChange < ACTIVE_MS;
    const tick = (now: number) => {
      if (!active()) {
        g.pause();
        raf = 0;
        last = 0;
        return;
      }
      if (last) {
        const next = g.frame(now, now - last);
        if (next !== null) setLevel(next);
      }
      last = now;
      raf = requestAnimationFrame(tick);
    };
    const kick = () => {
      if (raf) return;
      last = 0;
      raf = requestAnimationFrame(tick);
    };
    const unsubscribe = store.subscribe((s, prev) => {
      if (s.time !== prev.time) lastChange = performance.now();
      if (s.time !== prev.time || (s.playing && !prev.playing)) kick();
    });
    if (active()) kick();
    return () => {
      unsubscribe();
      cancelAnimationFrame(raf);
    };
  }, [live, motion, kept, store]);

  return {
    level,
    restore: () => {
      setKept(true);
      setLevel(0);
    },
  };
}
