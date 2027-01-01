'use client';

import { useCallback } from 'react';
import type { AtlasEvent } from '@/lib/data/schema';
import { centuryOf } from '@/lib/events/century';
import { eventStart } from '@/lib/events/topEvents';
import { loadCentury } from '@/lib/events/useCenturyEvents';
import { visibleRegion } from '@/lib/map/regions';
import type { SelectionFrom } from '@/lib/store/selection';
import { useAtlasStoreApi } from '@/lib/store/provider';

/**
 * Open an event (one selection model): time moves to its start, the Chronicle shows it, the
 * map highlights its polities and flies to its place (or fits its region). Called with the
 * full record, or with an id and start year from the light lane index: then the record comes
 * from its century's file and the camera moves once it has loaded.
 */
export function useOpenEvent() {
  const store = useAtlasStoreApi();
  return useCallback(
    (ev: AtlasEvent | { id: string; start: number }, from: SelectionFrom) => {
      const s = store.getState();
      s.setPlaying(false);
      const place = (e: AtlasEvent) => {
        const st = store.getState();
        if (st.selected?.kind !== 'event' || st.selected.id !== e.id) return;
        const region = visibleRegion(e.place);
        if (region) st.fitBounds(region.bbox);
        else if (e.place) st.flyTo(e.place.lon, e.place.lat);
      };
      if ('when' in ev) {
        s.setTime(eventStart(ev));
        s.openEvent(ev.id, { from, ...(ev.polity_ids.length ? { linked: ev.polity_ids } : {}) });
        place(ev);
        return;
      }
      s.setTime({ kind: 'year', year: ev.start });
      s.openEvent(ev.id, { from });
      void loadCentury(centuryOf(ev.start))
        .then((pack) => {
          const e = pack.events.find((x) => x.id === ev.id);
          if (!e) return;
          const st = store.getState();
          if (st.selected?.kind === 'event' && st.selected.id === e.id && e.polity_ids.length)
            st.openEvent(e.id, { from, linked: e.polity_ids });
          place(e);
        })
        .catch(() => undefined);
    },
    [store],
  );
}
