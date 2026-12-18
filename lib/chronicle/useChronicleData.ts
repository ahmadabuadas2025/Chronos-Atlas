'use client';

import { useEffect, useState } from 'react';
import type { ChronicleBundle } from './select';

let cached: Promise<ChronicleBundle> | null = null;

/** The Chronicle's records (GET /api/chronicle), fetched once per page load. */
export function useChronicleData(): ChronicleBundle | null {
  const [data, setData] = useState<ChronicleBundle | null>(null);
  useEffect(() => {
    let live = true;
    cached ??= fetch('/api/chronicle').then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<ChronicleBundle>;
    });
    cached.then((d) => live && setData(d)).catch(() => (cached = null));
    return () => {
      live = false;
    };
  }, []);
  return data;
}
