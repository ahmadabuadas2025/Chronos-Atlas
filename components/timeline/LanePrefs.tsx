'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import {
  DEFAULT_OPEN_LANES,
  LANES_COOKIE,
  lanesCookieValue,
  type LaneId,
} from '@/lib/timeline/lanes';

const YEAR = 60 * 60 * 24 * 365;

type LanePrefs = { open: ReadonlySet<LaneId>; toggle: (id: LaneId) => void };

const Ctx = createContext<LanePrefs | null>(null);

/**
 * The viewer's open timeline lanes. The `[locale]` layout reads the cookie and passes the
 * lanes in, so the server HTML already has the viewer's layout (no shift after hydration).
 * Changes are written back to the cookie (one year).
 */
export function LanePrefsProvider({
  initial,
  children,
}: {
  initial: readonly LaneId[];
  children: ReactNode;
}) {
  const [open, setOpen] = useState<ReadonlySet<LaneId>>(() => new Set(initial));
  const toggle = useCallback((id: LaneId) => {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      document.cookie = `${LANES_COOKIE}=${lanesCookieValue(next)}; path=/; max-age=${YEAR}; samesite=lax`;
      return next;
    });
  }, []);
  const value = useMemo(() => ({ open, toggle }), [open, toggle]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

const FALLBACK: LanePrefs = { open: new Set(DEFAULT_OPEN_LANES), toggle: () => {} };

/** Open lanes and the toggle (the default layout outside the provider, e.g. in unit renders). */
export function useLanePrefs(): LanePrefs {
  return useContext(Ctx) ?? FALLBACK;
}
