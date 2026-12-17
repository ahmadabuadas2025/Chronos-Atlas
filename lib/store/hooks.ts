'use client';

import { useAtlasStore } from './atlas';
import { serializeUrlState } from '@/lib/url/state';

/** The current shareable query string ("" or "?t=…&focus=…"), for links that keep state. */
export function useStateQuery(): string {
  const time = useAtlasStore((s) => s.time);
  const focus = useAtlasStore((s) => s.focus);
  const qs = serializeUrlState({ time, focus });
  return qs ? `?${qs}` : '';
}
