import type { PolityProps } from './geoCodec';

export type MapStatus = 'loading' | 'ready' | 'empty' | 'error';

/** What the map shows now (published by the map, read by the stats and the sidebar). */
export interface MapView {
  year: number | null;
  status: MapStatus;
  /** Polities in force and loaded, one record per polity (largest snapshot), largest first. */
  shown: PolityProps[];
  /** First year with borders in the data. */
  firstYear: number | null;
}

export const certaintyOf = (c: 0 | 1 | 2): 'low' | 'medium' | 'high' =>
  c === 0 ? 'low' : c === 1 ? 'medium' : 'high';
