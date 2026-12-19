'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { CountryInfo } from './logic';

const CountryContext = createContext<CountryInfo | null>(null);

/** The country view's country (null in the world view). */
export function CountryProvider({
  country,
  children,
}: {
  country: CountryInfo | null;
  children: ReactNode;
}) {
  return <CountryContext.Provider value={country}>{children}</CountryContext.Provider>;
}

export function useCountry(): CountryInfo | null {
  return useContext(CountryContext);
}

const borders = new Map<string, Promise<GeoJSON.Geometry>>();

/** The modern border (Natural Earth, public/data/countries/<iso>.json), fetched once. */
export function useCountryBorder(iso: string | null): GeoJSON.Geometry | null {
  const [border, setBorder] = useState<{ iso: string; g: GeoJSON.Geometry } | null>(null);
  useEffect(() => {
    if (!iso) return;
    let live = true;
    let p = borders.get(iso);
    if (!p) {
      p = fetch(`/data/countries/${iso}.json`)
        .then((r) => {
          if (!r.ok) throw new Error(String(r.status));
          return r.json() as Promise<GeoJSON.FeatureCollection>;
        })
        .then((fc) => fc.features[0]!.geometry);
      borders.set(iso, p);
    }
    p.then((g) => live && setBorder({ iso, g })).catch(() => borders.delete(iso));
    return () => {
      live = false;
    };
  }, [iso]);
  return iso && border?.iso === iso ? border.g : null;
}
