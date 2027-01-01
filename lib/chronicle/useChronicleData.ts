'use client';

import { useEffect, useMemo, useState } from 'react';
import { useCountry, useCountryBorder } from '@/lib/country/context';
import { filterBundle } from '@/lib/country/logic';
import type { ChronicleBundle } from './select';
import { useCenturyPacks } from '@/lib/events/useCenturyEvents';

let cached: Promise<ChronicleBundle> | null = null;

/**
 * Every published record (GET /api/chronicle, fetched once per page load), with the ranked
 * events of the moment's century and its neighbours merged in (loaded on demand).
 */
export function useAllChronicleData(): ChronicleBundle | null {
  const base = useBaseChronicle();
  const centuries = useCenturyPacks();
  return useMemo(() => {
    if (!base || !centuries.length) return base;
    const events = new Map(base.events.map((e) => [e.id, e]));
    const sources = new Map(base.sources.map((x) => [x.id, x]));
    for (const p of centuries) {
      for (const e of p.events) events.set(e.id, e);
      for (const x of p.sources) if (!sources.has(x.id)) sources.set(x.id, x);
    }
    return { ...base, events: [...events.values()], sources: [...sources.values()] };
  }, [base, centuries]);
}

function useBaseChronicle(): ChronicleBundle | null {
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
