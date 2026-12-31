'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import {
  CIV_ROWS_COOKIE,
  DEFAULT_OPEN_LANES,
  LANES_COOKIE,
  civRowsCookieValue,
  lanesCookieValue,
  type CivRowId,
  type LaneId,
} from '@/lib/timeline/lanes';

const YEAR = 60 * 60 * 24 * 365;

type LanePrefs = {
  open: ReadonlySet<LaneId>;
  toggle: (id: LaneId) => void;
  /** Closed continent rows of the civilizations lane (cookie chronos-civ-rows). */
  civClosed: ReadonlySet<CivRowId>;
  toggleCiv: (id: CivRowId) => void;
};

const Ctx = createContext<LanePrefs | null>(null);

/**
 * The viewer's open timeline lanes. The `[locale]` layout reads the cookie and passes the
 * lanes in, so the server HTML already has the viewer's layout (no shift after hydration).
 * Changes are written back to the cookie (one year).
 */
export function LanePrefsProvider({
  initial,
  initialCivClosed = [],
  children,
}: {
  initial: readonly LaneId[];
  initialCivClosed?: readonly CivRowId[];
  children: ReactNode;
}) {
  const [civClosed, setCivClosed] = useState<ReadonlySet<CivRowId>>(
    () => new Set(initialCivClosed),
  );
  const toggleCiv = useCallback((id: CivRowId) => {
    setCivClosed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      document.cookie = `${CIV_ROWS_COOKIE}=${civRowsCookieValue(next)}; path=/; max-age=${YEAR}; samesite=lax`;
      return next;
    });
  }, []);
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
  const value = useMemo(
    () => ({ open, toggle, civClosed, toggleCiv }),
    [open, toggle, civClosed, toggleCiv],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

const FALLBACK: LanePrefs = {
  open: new Set(DEFAULT_OPEN_LANES),
  toggle: () => {},
  civClosed: new Set(),
  toggleCiv: () => {},
};

/** Open lanes and the toggle (the default layout outside the provider, e.g. in unit renders). */
export function useLanePrefs(): LanePrefs {
  return useContext(Ctx) ?? FALLBACK;
}
