'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { useStore } from 'zustand';
import { serializeUrlState, type UrlState } from '@/lib/url/state';
import { createAtlasStore, type AtlasState, type AtlasStore } from './atlas';

const AtlasStoreContext = createContext<AtlasStore | null>(null);

export function AtlasStoreProvider({
  initialState,
  children,
}: {
  initialState: UrlState;
  children: ReactNode;
}) {
  const [store] = useState(() => createAtlasStore(initialState));
  return <AtlasStoreContext.Provider value={store}>{children}</AtlasStoreContext.Provider>;
}

export function useAtlasStoreApi(): AtlasStore {
  const store = useContext(AtlasStoreContext);
  if (!store) throw new Error('useAtlas must be used inside <AtlasStoreProvider>');
  return store;
}

export function useAtlas<T>(selector: (s: AtlasState) => T): T {
  return useStore(useAtlasStoreApi(), selector);
}

/** The current shareable query string ("" or "?t=…&focus=…"), for links that keep state. */
export function useStateQuery(): string {
  const time = useAtlas((s) => s.time);
  const focus = useAtlas((s) => s.focus);
  const qs = serializeUrlState({ time, focus });
  return qs ? `?${qs}` : '';
}
