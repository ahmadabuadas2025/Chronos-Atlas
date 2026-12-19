'use client';

import { useEffect, useMemo, useState } from 'react';
import { useCountry, useCountryBorder } from '@/lib/country/context';
import { filterBundle } from '@/lib/country/logic';
import type { ChronicleBundle } from './select';

let cached: Promise<ChronicleBundle> | null = null;

/** Every published record (GET /api/chronicle), fetched once per page load. */
export function useAllChronicleData(): ChronicleBundle | null {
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

/**
 * The Chronicle's records: everything in the world view; in the country view only what
 * belongs to the country (lib/country/logic.ts `filterBundle`), so the Chronicle, the Key
 * figures panel, the lanes and the Top events window all follow it. Null while loading.
 */
export function useChronicleData(): ChronicleBundle | null {
  const all = useAllChronicleData();
  const country = useCountry();
  const border = useCountryBorder(country?.iso ?? null);
  return useMemo(() => {
    if (!all) return null;
    if (!country) return all;
    return border ? filterBundle(all, border, country.periods) : null;
  }, [all, country, border]);
}
