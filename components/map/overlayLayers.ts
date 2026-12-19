/**
 * Routes and cities on the MapLibre map. Each overlay file ("pack") becomes one GeoJSON
 * source, added the first time a moment, zoom and view need it (MapLibre fetches and parses
 * it in its worker) and hidden, not removed, when they no longer do. The year is MapLibre
 * global state read by the paint opacity (`s` ≤ year ≤ `e`), so a year change only repaints:
 * no filter change, no re-tiling, exact on every frame.
 */
import type {
  ExpressionSpecification,
  LayerSpecification,
  Map as MLMap,
  MapGeoJSONFeature,
  PointLike,
} from 'maplibre-gl';
import { colors } from '@/lib/design/tokens';
import { DISABLED_SOURCES } from '@/lib/flags';
import type { Bounds } from '@/lib/map/geoIndex';
import {
  creditedSources,
  OVERLAY_BASE,
  packsFor,
  populationYear,
  type OverlayKind,
  type OverlayManifest,
  type Pack,
} from '@/lib/map/overlays';

export interface PlaceProps {
  n: string;
  a?: string;
  /** Where the Arabic name comes from when not the dataset itself ('wd' = Wikidata, unreviewed). */
  as?: 'wd';
  /** The living place's name today (Wikidata; Arabic, English), when it is not the ancient one. */
  m?: string;
  me?: string;
  s: number;
  e: number;
  c: 0 | 1 | 2;
  d: string;
  t: string;
  /** [year, population] when the population dataset has a figure for the year shown. */
  pop?: [number, number];
}
export interface RouteProps {
  n?: string;
  s: number;
  e: number;
  c: 0 | 1 | 2;
  d: string;
  t?: 1;
}
export type OverlayHit =
  { kind: 'place'; props: PlaceProps } | { kind: 'route'; props: RouteProps };

const MAX_SOURCES = 48;
const BEFORE = 'capitals-dot';

/** The feature is in force at the year in global state. */
const inYear: ExpressionSpecification = [
  'all',
  ['<=', ['get', 's'], ['global-state', 'year']],
  ['>=', ['get', 'e'], ['global-state', 'year']],
];

const lineWidth = (k: number): ExpressionSpecification => [
  'interpolate',
  ['linear'],
  ['zoom'],
  1,
  ['*', k, ['case', ['==', ['get', 't'], 1], 0.5, 0.9]],
  7,
  ['*', k, ['case', ['==', ['get', 't'], 1], 1.2, 2.2]],
];

/** One line layer per certainty: solid high, dashed medium, dotted low (as the borders). */
function routeLayers(id: string): LayerSpecification[] {
  return ([0, 1, 2] as const).map(
    (c) =>
      ({
        id: `${id}-r${c}`,
        type: 'line',
        source: id,
        filter: ['==', ['get', 'c'], c],
        layout: { 'line-cap': c === 0 ? 'round' : 'butt', 'line-join': 'round' },
        paint: {
          'line-color': colors.gold,
          'line-opacity': ['case', inYear, 0.85, 0],
          'line-width': lineWidth(c === 0 ? 1.1 : 1),
          ...(c === 1
            ? { 'line-dasharray': [3, 2] }
            : c === 0
              ? { 'line-dasharray': [0.1, 2] }
              : {}),
        },
      }) as LayerSpecification,
  );
}

/** Filled dot = high certainty, faint dot = medium, empty ring = low. */
function cityLayer(id: string, popYear: number | null): LayerSpecification {
  return {
    id: `${id}-c`,
    type: 'circle',
    source: id,
    paint: {
      'circle-radius': cityRadius(popYear),
      'circle-color': colors.parchment,
      'circle-opacity': ['case', inYear, ['match', ['get', 'c'], 2, 0.95, 1, 0.55, 0], 0],
      'circle-stroke-color': colors.parchment,
      'circle-stroke-width': 1,
      'circle-stroke-opacity': ['case', inYear, 0.9, 0],
    },
  };
}

/** Plain markers by place type; sized by population (area ∝ people) where there is a figure. */
function cityRadius(popYear: number | null): ExpressionSpecification {
  const base: ExpressionSpecification = ['match', ['get', 't'], ['m', 'k', 'u', 'c'], 2.6, 1.8];
  const sized: ExpressionSpecification =
    popYear === null
      ? base
      : [
          'case',
          ['has', `p${popYear}`],
          ['max', 2.6, ['*', 0.012, ['sqrt', ['to-number', ['get', `p${popYear}`]]]]],
          base,
        ];
  return ['interpolate', ['linear'], ['zoom'], 1, ['*', 0.8, sized], 7, ['*', 1.8, sized]];
}

export class OverlayLayers {
  private manifest: OverlayManifest | null = null;
  private added = new Map<string, { pack: Pack; used: number }>();
  private active: Pack[] = [];
  private activeKey = '';
  private year: number | null = null;
  private popKey: number | null = null;
  private sourcesKey = '';
  private last: Parameters<OverlayLayers['update']>[0] | null = null;

  constructor(
    private map: MLMap,
    private onSources: (ids: string[]) => void,
  ) {
    fetch(`${OVERLAY_BASE}/manifest.json`)
      .then((r) => (r.ok ? (r.json() as Promise<OverlayManifest>) : null))
      .then((m) => {
        // Datasets turned off by a flag are never loaded or credited.
        if (m) m.packs = m.packs.filter((p) => !p.sources.some((s) => DISABLED_SOURCES.has(s)));
        this.manifest = m;
        if (this.last) this.update(this.last);
      })
      .catch(() => {
        this.manifest = null;
      });
  }

  update(q: {
    year: number | null;
    zoom: number;
    bounds: Bounds;
    layers: Record<OverlayKind, boolean>;
  }) {
    this.last = q;
    if (!this.manifest) return;
    if (q.year !== null && q.year !== this.year) {
      this.year = q.year;
      this.map.setGlobalStateProperty('year', q.year);
    }

    const active = packsFor(this.manifest, q);
    const key = active.map((p) => p.id).join(',');
    if (key !== this.activeKey) {
      this.activeKey = key;
      this.active = active;
      const now = performance.now();
      const want = new Set(active.map((p) => p.id));
      for (const p of active) {
        const got = this.added.get(p.id);
        if (got) got.used = now;
        else this.add(p);
      }
      for (const [id, { pack }] of this.added)
        for (const l of this.layerIds(pack))
          this.map.setLayoutProperty(l, 'visibility', want.has(id) ? 'visible' : 'none');
      this.evict(want);
    }

    if (q.year !== null) {
      const pk = populationYear(this.manifest.popYears, q.year);
      if (pk !== this.popKey) {
        this.popKey = pk;
        for (const { pack } of this.added.values())
          if (pack.kind === 'cities')
            this.map.setPaintProperty(`${pack.id}-c`, 'circle-radius', cityRadius(pk));
      }
    }

    const sources = creditedSources(this.active, q.year);
    const sk = sources.join(',');
    if (sk !== this.sourcesKey) {
      this.sourcesKey = sk;
      this.onSources(sources);
    }
  }

  /** The place or route under a point (places first: they are smaller targets). */
  hit(point: { x: number; y: number }): OverlayHit | null {
    const y = this.year;
    if (y === null) return null;
    const box = (r: number): [PointLike, PointLike] => [
      [point.x - r, point.y - r],
      [point.x + r, point.y + r],
    ];
    // Features outside the year are drawn transparent; never report them.
    const shown = (f: MapGeoJSONFeature) =>
      Number(f.properties.s) <= y && y <= Number(f.properties.e);

    const cityLayers = this.active.filter((p) => p.kind === 'cities').map((p) => `${p.id}-c`);
    if (cityLayers.length) {
      const f = this.map.queryRenderedFeatures(box(5), { layers: cityLayers }).find(shown);
      if (f) {
        const p = f.properties as Record<string, unknown>;
        const py = populationYear(this.manifest?.popYears, y);
        const pv = py === null ? undefined : Number(p[`p${py}`]);
        return {
          kind: 'place',
          props: {
            n: String(p.n ?? ''),
            a: typeof p.a === 'string' ? p.a : undefined,
            as: p.as === 'wd' ? 'wd' : undefined,
            m: typeof p.m === 'string' ? p.m : undefined,
            me: typeof p.me === 'string' ? p.me : undefined,
            s: Number(p.s),
            e: Number(p.e),
            c: Number(p.c) as 0 | 1 | 2,
            d: String(p.d),
            t: String(p.t),
            pop: py !== null && pv && Number.isFinite(pv) ? [py, pv] : undefined,
          },
        };
      }
    }
    const routeLayers = this.active
      .filter((p) => p.kind === 'routes')
      .flatMap((p) => this.layerIds(p));
    if (routeLayers.length) {
      const f = this.map.queryRenderedFeatures(box(4), { layers: routeLayers }).find(shown);
      if (f) {
        const p = f.properties as Record<string, unknown>;
        return {
          kind: 'route',
          props: {
            n: typeof p.n === 'string' ? p.n : undefined,
            s: Number(p.s),
            e: Number(p.e),
            c: Number(p.c) as 0 | 1 | 2,
            d: String(p.d),
            t: p.t === 1 ? 1 : undefined,
          },
        };
      }
    }
    return null;
  }

  private layerIds(p: Pack): string[] {
    return p.kind === 'routes' ? [0, 1, 2].map((c) => `${p.id}-r${c}`) : [`${p.id}-c`];
  }

  private add(p: Pack) {
    // Pack urls in the manifest are site paths; deployed, the packs live on the CDN.
    this.map.addSource(p.id, {
      type: 'geojson',
      data: p.url.replace(/^\/data\/overlays/, OVERLAY_BASE),
    });
    const before = this.map.getLayer(BEFORE) ? BEFORE : undefined;
    // Cities go just below the capitals; routes just below the first city layer, so every
    // marker sits above every road.
    const firstCity = [...this.added.values()].find((a) => a.pack.kind === 'cities');
    const routeBefore = firstCity ? `${firstCity.pack.id}-c` : before;
    if (p.kind === 'routes') for (const l of routeLayers(p.id)) this.map.addLayer(l, routeBefore);
    else this.map.addLayer(cityLayer(p.id, this.popKey), before);
    this.added.set(p.id, { pack: p, used: performance.now() });
  }

  private evict(keep: Set<string>) {
    if (this.added.size <= MAX_SOURCES) return;
    const old = [...this.added.values()]
      .filter((a) => !keep.has(a.pack.id))
      .sort((a, b) => a.used - b.used);
    for (const { pack } of old.slice(0, this.added.size - MAX_SOURCES)) {
      for (const l of this.layerIds(pack)) this.map.removeLayer(l);
      this.map.removeSource(pack.id);
      this.added.delete(pack.id);
    }
  }
}
