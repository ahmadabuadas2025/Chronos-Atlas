'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { selectUrlState } from '@/lib/store/atlas';
import { useAtlasStoreApi } from '@/lib/store/provider';
import { parseUrlState, serializeUrlState } from '@/lib/url/state';

/**
 * Keeps the store and the query string (?t=…&focus=…) in step after the first render.
 * The first render is already correct: the server seeds the store from searchParams.
 * URL -> store on back/forward; store -> URL via replaceState (no navigation).
 */
export function UrlStateSync() {
  const store = useAtlasStoreApi();
  const searchParams = useSearchParams();

  useEffect(() => {
    store.getState().hydrate(parseUrlState(new URLSearchParams(searchParams.toString())));
  }, [store, searchParams]);

  useEffect(
    () =>
      store.subscribe((state) => {
        const current = window.location.search.replace(/^\?/, '');
        const next = serializeUrlState(selectUrlState(state), new URLSearchParams(current));
        if (next === current) return;
        const url = `${window.location.pathname}${next ? `?${next}` : ''}${window.location.hash}`;
        window.history.replaceState(window.history.state, '', url);
      }),
    [store],
  );

  return null;
}
