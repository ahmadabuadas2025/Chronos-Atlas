'use client';

import { useEffect, useState } from 'react';
import type { MapMeta } from './meta';

let cached: Promise<MapMeta> | null = null;

/** Map metadata (GET /api/map-meta), fetched once per page load. */
export function useMapMeta(): MapMeta | null {
  const [meta, setMeta] = useState<MapMeta | null>(null);
  useEffect(() => {
    let live = true;
    cached ??= fetch('/api/map-meta').then((r) => r.json() as Promise<MapMeta>);
    cached.then((m) => live && setMeta(m)).catch(() => (cached = null));
    return () => {
      live = false;
    };
  }, []);
  return meta;
}
