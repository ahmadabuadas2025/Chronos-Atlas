'use client';

import { useCallback } from 'react';
import type { Figure } from '@/lib/data/schema';
import { figurePolityAt } from '@/lib/figures/keyFigures';
import { capitalsAt } from '@/lib/map/meta';
import { useMapMeta } from '@/lib/map/useMapMeta';
import { useAtlasStoreApi } from '@/lib/store/provider';
import type { SelectionFrom } from '@/lib/store/selection';

/**
 * Opening a figure: their profile in the Chronicle, their polity highlighted on the map, and
 * the camera flying to that polity's capital at the moment shown (no capital in the data: no
 * flight). `at` moves time first (the timeline lanes jump to the person).
 */
export function useOpenFigure() {
  const store = useAtlasStoreApi();
  const meta = useMapMeta();
  return useCallback(
    (f: Figure, at?: number, from: SelectionFrom = 'panel') => {
      const s = store.getState();
      if (at !== undefined) s.setTime({ kind: 'year', year: at });
      const t = store.getState().time;
      const year = t.kind === 'year' ? t.year : null;
      const pid = figurePolityAt(f, year);
      const polity = pid ? meta?.polities[pid] : undefined;
      if (pid && polity) {
        const cap = year !== null ? capitalsAt(polity, year)[0] : undefined;
        if (cap) s.flyTo(cap[2], cap[3]);
      }
      // One selection: the person, with their polity outlined (or none).
      s.openFigure(f.id, {
        prophet: f.kind === 'prophet',
        polity: pid && polity ? pid : null,
        from,
      });
    },
    [store, meta],
  );
}
