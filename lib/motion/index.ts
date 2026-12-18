'use client';

import { useSyncExternalStore } from 'react';

/** Shared easing (cubic-bezier) and durations. */
export const EASE = [0.22, 1, 0.36, 1] as const;
export const DURATION = { fast: 150, base: 300, slow: 600 } as const;

const QUERY = '(prefers-reduced-motion: reduce)';

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(QUERY).matches;
}

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

/** True when the user asked for reduced motion (false on the server). */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribe, prefersReducedMotion, () => false);
}

/** The EASE curve as a function of t in [0, 1] (for rAF-driven animation). */
export function ease(t: number): number {
  const [x1, y1, x2, y2] = EASE;
  // Solve x(s) = t by Newton's method, then return y(s).
  const bez = (s: number, a: number, b: number) =>
    3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  let s = t;
  for (let k = 0; k < 6; k++) {
    const x = bez(s, x1, x2) - t;
    const dx = 3 * x1 * (1 - s) ** 2 + 6 * (x2 - x1) * s * (1 - s) + 3 * (1 - x2) * s * s;
    if (Math.abs(dx) < 1e-6) break;
    s = Math.min(1, Math.max(0, s - x / dx));
  }
  return bez(s, y1, y2);
}
