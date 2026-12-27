'use client';

import { useEffect, useState } from 'react';
import type { MapMeta } from './meta';

let cached: Promise<MapMeta> | null = null;

/** Resolves once the page has loaded and the browser is idle (or after 2 s at most). */
function afterFirstPaint(): Promise<void> {
  return new Promise((resolve) => {
    const idle = () =>
      'requestIdleCallback' in window
        ? requestIdleCallback(() => resolve(), { timeout: 2000 })
        : setTimeout(resolve, 200);
    if (document.readyState === 'complete') idle();
    else addEventListener('load', idle, { once: true });
  });
}

/**
 * Map metadata (GET /api/map-meta, ~190 kB), fetched once per page load, after the first
 * paint: the map picture, its fonts and scripts come first (phase 14 mobile performance).
 */
export function useMapMeta(): MapMeta | null {
  const [meta, setMeta] = useState<MapMeta | null>(null);
  useEffect(() => {
    let live = true;
    cached ??= afterFirstPaint()
      .then(() => fetch('/api/map-meta'))
      .then((r) => r.json() as Promise<MapMeta>);
    cached.then((m) => live && setMeta(m)).catch(() => (cached = null));
    return () => {
      live = false;
    };
  }, []);
  return meta;
}
