'use client';

import { useEffect, useState } from 'react';
import { useAtlas } from '@/lib/store/provider';
import { centuryOf, FIRST_CENTURY, LAST_CENTURY, stepCentury, type Century } from './century';
import type { CenturyEvents, EventIndexEntry } from './types';

const packs = new Map<Century, Promise<CenturyEvents>>();

/** One century's ranked events (GET /api/events/c/<c>), fetched once per page load. */
export function loadCentury(c: Century): Promise<CenturyEvents> {
  let p = packs.get(c);
  if (!p) {
    p = fetch(`/api/events/c/${c}`).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<CenturyEvents>;
    });
    packs.set(c, p);
    p.catch(() => packs.delete(c));
  }
  return p;
}

/** The century of the moment shown (null in deep time). */
export function useCurrentCentury(): Century | null {
  return useAtlas((s) => (s.time.kind === 'year' ? centuryOf(s.time.year) : null));
}

/**
 * The ranked events of the moment's century and its two neighbours, loaded on demand (the
 * Chronicle, Top events and the events panel read them merged into the Chronicle bundle).
 */
export function useCenturyPacks(): CenturyEvents[] {
  const c = useCurrentCentury();
  const [loaded, setLoaded] = useState<CenturyEvents[]>([]);
  useEffect(() => {
    if (c === null) return;
    let live = true;
    const want = [c, stepCentury(c, -1), stepCentury(c, 1)].filter(
      (x) => x >= FIRST_CENTURY && x <= LAST_CENTURY,
    );
    void Promise.all(want.map((x) => loadCentury(x).catch(() => null))).then((got) => {
      if (live) setLoaded(got.filter((x): x is CenturyEvents => x !== null));
    });
    return () => {
      live = false;
    };
  }, [c]);
  return loaded;
}

let index: Promise<EventIndexEntry[]> | null = null;

/** The light index of every ranked event (the Events lane), fetched once. */
export function useEventIndex(): EventIndexEntry[] | null {
  const [data, setData] = useState<EventIndexEntry[] | null>(null);
  useEffect(() => {
    let live = true;
    index ??= fetch('/api/events/index').then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<EventIndexEntry[]>;
    });
    index.then((d) => live && setData(d)).catch(() => (index = null));
    return () => {
      live = false;
    };
  }, []);
  return data;
}
