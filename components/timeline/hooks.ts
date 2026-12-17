'use client';

import { useEffect, useMemo, useState, type RefObject } from 'react';

/** Width of an element in px, kept current with a ResizeObserver (0 on the server). */
export function useElementWidth(ref: RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setWidth(entry.contentRect.width);
    });
    ro.observe(el);
    setWidth(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}

/**
 * Text width in px for the font of `probe` (a hidden element with the tick label class),
 * measured on a canvas and cached. Re-measures once web fonts have loaded.
 */
export function useTextMeasure(probe: RefObject<HTMLElement | null>, key: string) {
  const [fontsVersion, setFontsVersion] = useState(0);
  useEffect(() => {
    let alive = true;
    document.fonts?.ready.then(() => alive && setFontsVersion((v) => v + 1));
    return () => {
      alive = false;
    };
  }, []);

  return useMemo(() => {
    const cache = new Map<string, number>();
    let ctx: CanvasRenderingContext2D | null = null;
    let font = '';
    return (text: string): number => {
      const hit = cache.get(text);
      if (hit !== undefined) return hit;
      if (!ctx && typeof document !== 'undefined') {
        ctx = document.createElement('canvas').getContext('2d');
        const el = probe.current;
        if (el) {
          const s = getComputedStyle(el);
          font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
        }
      }
      let w = text.length * 8;
      if (ctx && font) {
        ctx.font = font;
        w = ctx.measureText(text).width;
      }
      cache.set(text, w);
      return w;
    };
    // key (locale) and fontsVersion invalidate the cache.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [probe, key, fontsVersion]);
}
