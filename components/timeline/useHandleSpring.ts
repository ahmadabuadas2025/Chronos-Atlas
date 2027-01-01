'use client';

import { useLayoutEffect, useRef, type RefObject } from 'react';

/**
 * Spring physics on the timeline handle (phase 12). The slider itself always sits at the true
 * position (tests, focus ring, screen readers); only its visual parts are offset with a
 * transform that springs back to zero after a jump (keys, Play, markers, URL). Dragging and
 * disabled motion snap at once. DOM writes only: React does not re-render per frame.
 */
const STIFFNESS = 260;
const DAMPING = 24;

export function useHandleSpring(
  refs: readonly RefObject<HTMLElement | null>[],
  fraction: number,
  width: number,
  { enabled, rtl, dragging }: { enabled: boolean; rtl: boolean; dragging: RefObject<boolean> },
) {
  const px = fraction * width;
  const last = useRef<number | null>(null);
  const lastWidth = useRef(width);
  const offset = useRef(0);
  const velocity = useRef(0);
  const raf = useRef(0);

  useLayoutEffect(() => {
    const apply = () => {
      const x = rtl ? -offset.current : offset.current;
      for (const r of refs)
        if (r.current) r.current.style.transform = x ? `translateX(${x.toFixed(2)}px)` : '';
    };
    const prev = last.current;
    last.current = px;
    // Only a change of time springs: when the track is measured or resized (first layout,
    // fonts, rotation) the handle moves with it at once. Springing there slid it in from far
    // outside the track on load (86 px of sideways scroll at 375 px in Arabic).
    const resized = width !== lastWidth.current;
    lastWidth.current = width;
    if (prev === null || resized || !enabled || dragging.current || !Number.isFinite(prev)) {
      cancelAnimationFrame(raf.current);
      offset.current = 0;
      velocity.current = 0;
      apply();
      return;
    }
    // Keep the visual where it was; the spring carries it to the new position. Never outside
    // the track: the visual position px + offset stays within [0, width] (overshoot included).
    const clamp = (o: number) => Math.min(width - px, Math.max(-px, o));
    offset.current = clamp(offset.current + prev - px);
    cancelAnimationFrame(raf.current);
    let t0 = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.032, (now - t0) / 1000);
      t0 = now;
      const a = -STIFFNESS * offset.current - DAMPING * velocity.current;
      velocity.current += a * dt;
      offset.current = clamp(offset.current + velocity.current * dt);
      if (Math.abs(offset.current) < 0.3 && Math.abs(velocity.current) < 5) {
        offset.current = 0;
        velocity.current = 0;
        apply();
        return;
      }
      apply();
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    // refs are stable objects; px drives the effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [px, width, enabled, rtl]);

  useLayoutEffect(() => () => cancelAnimationFrame(raf.current), []);
}
