'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { selectUrlState, useAtlasStore } from '@/lib/store/atlas';
import { parseUrlState, serializeUrlState } from '@/lib/url/state';

/**
 * Two-way sync between the Zustand store and the query string (?t=…&focus=…).
 * URL -> store on load and on back/forward; store -> URL via replaceState (no navigation).
 */
export function UrlStateSync() {
  const searchParams = useSearchParams();

  useEffect(() => {
    useAtlasStore.getState().hydrate(parseUrlState(new URLSearchParams(searchParams.toString())));
  }, [searchParams]);

  useEffect(
    () =>
      useAtlasStore.subscribe((state) => {
        const current = window.location.search.replace(/^\?/, '');
        const next = serializeUrlState(selectUrlState(state), new URLSearchParams(current));
        if (next === current) return;
        const url = `${window.location.pathname}${next ? `?${next}` : ''}${window.location.hash}`;
        window.history.replaceState(window.history.state, '', url);
      }),
    [],
  );

  return null;
}
