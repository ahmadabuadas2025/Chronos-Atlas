'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { selectUrlState } from '@/lib/store/atlas';
import { useAtlasStoreApi } from '@/lib/store/provider';
import { debounce } from '@/lib/perf/rafThrottle';
import { parseUrlState, serializeUrlState } from '@/lib/url/state';

const URL_WRITE_DELAY_MS = 150;

/**
 * Keeps the store and the query string (?t=…&focus=…) in step after the first render.
 * The first render is already correct: the server seeds the store from searchParams.
 * URL -> store on back/forward; store -> URL via replaceState (no navigation).
 */
export function UrlStateSync() {
  const store = useAtlasStoreApi();
  const searchParams = useSearchParams();

  // The query string this component last wrote. Next.js reports our own replaceState as a
  // searchParams change; hydrating from it could rewind the store mid-drag, so skip it.
  const lastWritten = useRef<string | null>(null);

  useEffect(() => {
    const qs = searchParams.toString();
    if (qs === lastWritten.current) return;
    store.getState().hydrate(parseUrlState(new URLSearchParams(qs)));
  }, [store, searchParams]);

  useEffect(() => {
    // Browsers rate-limit history.replaceState (Safari throws after ~100 calls in 30 s), so
    // while the timeline is dragged the URL is written once things settle.
    const write = () => {
      const current = window.location.search.replace(/^\?/, '');
      const next = serializeUrlState(
        selectUrlState(store.getState()),
        new URLSearchParams(current),
      );
      if (next === current) return;
      lastWritten.current = next;
      const url = `${window.location.pathname}${next ? `?${next}` : ''}${window.location.hash}`;
      window.history.replaceState(window.history.state, '', url);
    };
    const debounced = debounce(write, URL_WRITE_DELAY_MS);
    const unsubscribe = store.subscribe(() => debounced());
    return () => {
      unsubscribe();
      debounced.cancel();
    };
  }, [store]);

  return null;
}
