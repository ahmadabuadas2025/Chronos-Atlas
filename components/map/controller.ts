/**
 * World map controller: MapLibre plus the geo worker, outside React so timeline drags never
 * re-render the map. Each moment's polities live in one of two GeoJSON sources ("slots");
 * which snapshots show is feature state (v = 0…1), so a year change only repaints and a new
 * file never blocks the main thread (MapLibre parses it in its worker). Changes cross-fade
 * (300 ms) or, for one polity changing shape, morph; both are skipped while scrubbing and
 * under reduced motion.
 */
// MapLibre's stylesheet loads with this chunk (the map is lazy), not in the page's CSS.
import 'maplibre-gl/dist/maplibre-gl.css';
import { MapFx } from './mapFx';
import maplibregl, {
  type ExpressionSpecification,
  type FilterSpecification,
  type GeoJSONSource,
  type LayerSpecification,
  type Map as MLMap,
  type MapMouseEvent,
  type StyleSpecification,
} from 'maplibre-gl';
import { colors } from '@/lib/design/tokens';
import { DURATION, ease } from '@/lib/motion';
import type { PolityProps } from '@/lib/map/geoCodec';
import {
  bucketIndex,
  bucketUrl,
  centuryOf,
  hasIndex,
  GEO_BASE,
  indexUrl,
  lodForZoom,
  neighbourBucket,
  snapshotUrl,
  snapshotsAt,
  type Bounds,
  type IndexEntry,
  type Manifest,
} from '@/lib/map/geoIndex';
import type { WorkerRequest, WorkerResponse } from '@/lib/map/geo.worker';
import { placeLabels, type LabelCandidate } from '@/lib/map/labels';
import type { EarlyPlace } from '@/lib/map/early';
import { capitalsAt, type CapitalTuple, type FocusPlaceNow, type MapMeta } from '@/lib/map/meta';
import type { ProphetStar } from '@/lib/map/prophetStars';
import type { MapStatus, MapView } from '@/lib/map/view';
import { OverlayLayers, type PlaceProps, type RouteProps } from './overlayLayers';

type SlotName = 'pa' | 'pb';
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
interface Slot {
  name: SlotName;
  key: string | null;
  lod: number;
  props: Map<string, PolityProps>;
  visible: Set<string>;
  url: string | null;
  /** Years this slot's data is complete for (outside it, newer files are needed). */
  range: [number, number] | null;
}

export type MapHover =
  | { kind: 'polity'; x: number; y: number; props: PolityProps }
  | { kind: 'capital'; x: number; y: number; polity: string; capital: CapitalTuple }
  | { kind: 'place'; x: number; y: number; props: PlaceProps }
  | { kind: 'route'; x: number; y: number; props: RouteProps }
  | { kind: 'focus-place'; x: number; y: number; place: FocusPlaceNow }
  | { kind: 'prophet-star'; x: number; y: number; star: ProphetStar }
  | { kind: 'early-place'; x: number; y: number; place: EarlyPlace };

export interface ControllerOptions {
  container: HTMLElement;
  labels: HTMLElement;
  meta: MapMeta;
  locale: 'en' | 'ar';
  reducedMotion: boolean;
  onView: (v: MapView) => void;
  onHover: (h: MapHover | null) => void;
  /**
   * A click: what is under it (a polity, a capital, a place, an early site, a prophet's star),
   * or null on empty map. The page turns it into the one selection.
   */
  onSelect: (hit: MapHover | null) => void;
  /** Source ids of the routes and cities on screen (for the credit line). */
  onSources: (ids: string[]) => void;
  /**
   * Country view: start fitted to the country, draw its modern border (dashed) and rivers,
   * and fill the ruling polity in gold (`setRuling`).
   */
  country?: { iso: string; bbox: readonly [number, number, number, number] } | null;
  /**
   * The opening camera (lib/map/poster.ts cameraFor), shared with the map picture shown
   * before MapLibre loads, so the two line up exactly. Without it: the old bounds/centre.
   */
  camera?: { lon: number; lat: number; zoom: number } | null;
}

/** Islamic focus state for the map (setIslamFocus). */
export interface IslamFocus {
  muslim: string[];
  places: FocusPlaceNow[];
}

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

/** A five-pointed gold star with a dark outline, 2x (30 px drawn at 15 px). */
function starImage(): ImageData {
  const n = 30;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? n * 0.2 : n * 0.46;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    g.lineTo(n / 2 + r * Math.cos(a), n / 2 + 1 + r * Math.sin(a));
  }
  g.closePath();
  g.fillStyle = colors.goldBright;
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = colors.obsidian;
  g.stroke();
  return g.getImageData(0, 0, n, n);
}
const SCRUB_MS = 180;
const MORPH_POINTS = 160;

const vis: ExpressionSpecification = ['coalesce', ['feature-state', 'v'], 0];

function graticule(step = 15) {
  const features = [];
  for (let lon = -180; lon <= 180; lon += step)
    features.push({
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: Array.from({ length: 35 }, (_, k) => [lon, -85 + k * 5]),
      },
    });
  for (let lat = -75; lat <= 75; lat += step)
    features.push({
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: Array.from({ length: 73 }, (_, k) => [-180 + k * 5, lat]),
      },
    });
  return { type: 'FeatureCollection', features } as GeoJSON.FeatureCollection;
}

function slotLayers(s: SlotName): LayerSpecification[] {
  const width: ExpressionSpecification = ['interpolate', ['linear'], ['zoom'], 1, 0.6, 6, 1.6];
  const wide: ExpressionSpecification = ['interpolate', ['linear'], ['zoom'], 1, 0.9, 6, 2.4];
  const line = (c: 0 | 1 | 2, extra: Record<string, unknown>): LayerSpecification =>
    ({
      id: `${s}-line-${c}`,
      type: 'line',
      source: s,
      filter: ['==', ['get', 'c'], c],
      layout: { 'line-join': 'round', ...(c === 0 ? { 'line-cap': 'round' } : {}) },
      paint: {
        'line-color': colors.parchment,
        'line-opacity': ['*', 0.6, vis],
        'line-width': c === 0 ? wide : width,
        ...extra,
      },
    }) as LayerSpecification;
  return [
    {
      id: `${s}-fill`,
      type: 'fill',
      source: s,
      paint: { 'fill-color': ['get', 'k'], 'fill-opacity': ['*', 0.7, vis] },
    },
    {
      id: `${s}-hatch`,
      type: 'fill',
      source: s,
      filter: ['==', ['get', 'c'], 0],
      paint: { 'fill-pattern': 'hatch', 'fill-opacity': ['*', 0.5, vis] },
    },
    line(2, {}),
    line(1, { 'line-dasharray': [4, 3] }),
    line(0, { 'line-dasharray': [0.2, 2.4] }),
    {
      id: `${s}-sel`,
      type: 'line',
      source: s,
      filter: ['==', ['get', 'p'], ''],
      paint: { 'line-color': colors.goldBright, 'line-width': 2.4, 'line-opacity': vis },
    },
  ];
}

const EMPIRE_LAYERS = (['pa', 'pb'] as const).flatMap((s) =>
  ['fill', 'hatch', 'line-2', 'line-1', 'line-0', 'sel'].map((l) => `${s}-${l}`),
);

function style(): StyleSpecification {
  const coast = (id: string, source: string, zoom: Record<string, number>): LayerSpecification =>
    ({
      id,
      type: 'line',
      source,
      ...zoom,
      paint: { 'line-color': colors.gold, 'line-opacity': 0.45, 'line-width': 0.8 },
    }) as LayerSpecification;
  return {
    version: 8,
    sources: {
      graticule: { type: 'geojson', data: graticule() },
      land110: { type: 'geojson', data: '/data/base/land-110m.json' },
      land50: { type: 'geojson', data: '/data/base/land-50m.json' },
      pa: { type: 'geojson', data: EMPTY, promoteId: 'id' },
      pb: { type: 'geojson', data: EMPTY, promoteId: 'id' },
      morph: { type: 'geojson', data: EMPTY },
      capitals: { type: 'geojson', data: EMPTY },
    },
    layers: [
      { id: 'ocean', type: 'background', paint: { 'background-color': colors.ocean } },
      {
        id: 'graticule',
        type: 'line',
        source: 'graticule',
        paint: { 'line-color': colors.parchment, 'line-opacity': 0.07, 'line-width': 0.6 },
      },
      {
        id: 'land110',
        type: 'fill',
        source: 'land110',
        maxzoom: 3,
        paint: { 'fill-color': colors.land },
      },
      {
        id: 'land50',
        type: 'fill',
        source: 'land50',
        minzoom: 3,
        paint: { 'fill-color': colors.land },
      },
      ...slotLayers('pa'),
      ...slotLayers('pb'),
      {
        id: 'morph-fill',
        type: 'fill',
        source: 'morph',
        paint: { 'fill-color': ['get', 'k'], 'fill-opacity': 0.7 },
      },
      {
        id: 'morph-line',
        type: 'line',
        source: 'morph',
        paint: { 'line-color': colors.parchment, 'line-opacity': 0.6, 'line-width': 0.8 },
      },
      coast('coast110', 'land110', { maxzoom: 3 }),
      coast('coast50', 'land50', { minzoom: 3 }),
      {
        id: 'capitals-dot',
        type: 'circle',
        source: 'capitals',
        paint: {
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 1, 2.5, 6, 5],
          'circle-color': colors.goldBright,
          'circle-stroke-color': colors.obsidian,
          'circle-stroke-width': 1.2,
        },
      },
    ],
  };
}

/** Diagonal hatching for low-certainty borders. */
function hatchImage(): ImageData {
  const n = 8;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const ctx = c.getContext('2d')!;
  ctx.strokeStyle = colors.parchment;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, n);
  ctx.lineTo(n, 0);
  ctx.moveTo(-1, 1);
  ctx.lineTo(1, -1);
  ctx.moveTo(n - 1, n + 1);
  ctx.lineTo(n + 1, n - 1);
  ctx.stroke();
  return ctx.getImageData(0, 0, n, n);
}

const near = (a: CapitalTuple, b: CapitalTuple) =>
  Math.abs(a[2] - b[2]) < 0.1 && Math.abs(a[3] - b[3]) < 0.1;

export class MapController {
  private map: MLMap;
  private worker: Worker;
  private reqId = 0;
  private pending = new Map<number, (r: WorkerResponse) => void>();
  private manifest: Manifest | null = null;
  private indexes = new Map<string, Promise<IndexEntry[]>>();
  private slots: Record<SlotName, Slot> = {
    pa: {
      name: 'pa',
      key: null,
      lod: 0,
      props: new Map(),
      visible: new Set(),
      url: null,
      range: null,
    },
    pb: {
      name: 'pb',
      key: null,
      lod: 0,
      props: new Map(),
      visible: new Set(),
      url: null,
      range: null,
    },
  };
  private active: SlotName = 'pa';
  private ready = false;
  /** A click that came before the style was ready (replayed once it is). */
  private pendingClick: { x: number; y: number } | null = null;
  private year: number | null = null;
  private lastChange = 0;
  private direction: 1 | -1 = 1;
  private applySeq = 0;
  private loadingKey: string | null = null;
  private status: MapStatus = 'loading';
  private tweens: { slot: SlotName; id: string; from: number; to: number }[] = [];
  private morphs: { to: string; parts: [Float64Array, Float64Array][]; k: string }[] = [];
  private animStart = 0;
  private raf = 0;
  private labelRaf = 0;
  private labelEls = new Map<string, HTMLSpanElement>();
  private measure = document.createElement('canvas').getContext('2d')!;
  private textWidths = new Map<string, number>();
  private selected: string | null = null;
  private region: GeoJSON.FeatureCollection | null = null;
  private capitalsKey = '';
  private destroyed = false;
  private fx: MapFx | null = null;
  private playing = false;

  private effects(): MapFx {
    this.fx ??= new MapFx(this.map, {
      capitalOf: (polity, year) => {
        const meta = this.o.meta.polities[polity];
        const c = meta ? capitalsAt(meta, year)[0] : undefined;
        return c ? [c[2], c[3]] : null;
      },
      colorOf: (polity) => colors[this.o.meta.polities[polity]?.[2] ?? 'bronze'],
      fixedCamera: !!this.o.country,
    });
    this.fx.setEnabled(!this.o.reducedMotion);
    this.fx.setWaves(this.effectsLevel < 2);
    this.fx.setPlaying(this.playing);
    return this.fx;
  }

  /** Play state (camera drift follows the change only while playing). */
  setPlaying(on: boolean) {
    this.playing = on;
    this.fx?.setPlaying(on);
  }

  constructor(private o: ControllerOptions) {
    this.worker = new Worker(new URL('../../lib/map/geo.worker.ts', import.meta.url), {
      type: 'module',
    });
    this.worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
      this.pending.get(e.data.id)?.(e.data);
      this.pending.delete(e.data.id);
    };
    const hex = Object.fromEntries(
      Object.entries(o.meta.polities).map(([id, p]) => [id, colors[p[2]]]),
    );
    void this.ask({ type: 'colors', colors: hex });

    this.map = new maplibregl.Map({
      container: o.container,
      style: style(),
      // The country view opens fitted to the country; the world view on the Middle East.
      ...(o.camera
        ? { center: [o.camera.lon, o.camera.lat] as [number, number], zoom: o.camera.zoom }
        : o.country
          ? {
              bounds: [
                [o.country.bbox[0], o.country.bbox[1]],
                [o.country.bbox[2], o.country.bbox[3]],
              ] as [[number, number], [number, number]],
              fitBoundsOptions: { padding: 32 },
            }
          : { center: [45, 32] as [number, number], zoom: 1.4 }),
      minZoom: 0.8,
      maxZoom: 7,
      renderWorldCopies: false,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      fadeDuration: 0,
    });
    this.map.touchZoomRotate.disableRotation();
    this.map.keyboard.disableRotation();
    this.map.on('load', () => {
      // For tests: the opening camera, to compare with the map picture's (lib/map/poster.ts).
      const c0 = this.map.getCenter();
      o.container.dataset.camera = `${c0.lng},${c0.lat},${this.map.getZoom()}`;
      this.map.addImage('hatch', hatchImage());
      this.overlays = new OverlayLayers(this.map, o.onSources);
      // The open event's region (Natural Earth outline): a faint dashed gold line on top.
      this.map.addSource('event-region', { type: 'geojson', data: EMPTY });
      this.map.addLayer({
        id: 'event-region-line',
        type: 'line',
        source: 'event-region',
        paint: {
          'line-color': '#f0d48a',
          'line-opacity': 0.55,
          'line-width': 1.5,
          'line-dasharray': [3, 2],
        },
      });
      if (this.region) this.setRegion(this.region);
      if (o.country) this.addCountryLayers(o.country.iso);
      this.ready = true;
      this.paintPolities();
      if (this.islam !== null) this.setIslamFocus(this.islam);
      if (this.stars.length) this.setProphetStars(this.stars);
      if (this.early.length) this.setEarlyPlaces(this.early);
      this.setSelected(this.selected, this.linked);
      this.applyLayers();
      void this.apply();
      this.updateTrips();
    });
    this.map.on('move', () => this.scheduleLabels());
    this.map.on('moveend', () => {
      this.updateOverlays();
      void this.apply();
    });
    this.map.on('mousemove', (e) => this.hover(e));
    this.map.on('mouseout', () => {
      this.map.getCanvas().style.cursor = '';
      o.onHover(null);
    });
    this.map.on('click', (e) => this.click(e));
    // Browser automation only (navigator.webdriver: Playwright, also against the live site):
    // where a longitude/latitude is on screen, so tests can click a known place.
    if (navigator.webdriver)
      (window as unknown as { __atlasProject?: unknown }).__atlasProject = (
        lon: number,
        lat: number,
      ) => {
        const p = this.map.project([lon, lat]);
        const r = this.map.getContainer().getBoundingClientRect();
        return { x: r.left + p.x, y: r.top + p.y };
      };

    fetch(`${GEO_BASE}/manifest.json`)
      .then((r) =>
        r.ok ? (r.json() as Promise<Manifest>) : Promise.reject(new Error(String(r.status))),
      )
      .then((m) => {
        this.manifest = m;
        void this.apply();
      })
      .catch(() => {
        this.status = 'error';
        this.emit();
      });
  }

  /* ---------- public ---------- */

  setYear(year: number | null) {
    if (year === this.year) return;
    const now = performance.now();
    if (year !== null && this.year !== null) {
      this.direction = year >= this.year ? 1 : -1;
      this.moving = true;
    }
    this.scrubbing = now - this.lastChange < SCRUB_MS;
    this.lastChange = now;
    this.year = year;
    void this.apply();
    this.updateTrips();
  }

  private trips: import('./tripsFx').TripsFx | null = null;
  private tripsLoading = false;

  /** Travellers on the roads: Roads layer on, motion enabled, a pack in force (lazy chunk). */
  private updateTrips() {
    const show =
      this.ready &&
      this.layers.routes &&
      !this.o.reducedMotion &&
      this.effectsLevel < 1 &&
      this.year !== null;
    if (this.trips) {
      void this.trips.update(this.year, show);
      return;
    }
    if (!show || this.tripsLoading) return;
    this.tripsLoading = true;
    void import('./tripsFx').then(({ TripsFx }) => {
      if (this.destroyed) return;
      this.trips = new TripsFx(this.map, (n) => {
        this.o.container.dataset.trips = String(n);
      });
      this.updateTrips();
    });
  }

  private linked: string[] = [];

  /** Outline the selected polity, and with it any linked ones (a civilization's polities). */
  setSelected(polity: string | null, linked: readonly string[] = []) {
    this.selected = polity;
    this.linked = [...linked];
    if (!this.ready) return;
    const ids = [...new Set([...(polity ? [polity] : []), ...this.linked])];
    for (const s of ['pa', 'pb'] as const)
      this.map.setFilter(`${s}-sel`, ['in', ['get', 'p'], ['literal', ids]] as FilterSpecification);
    this.o.container.dataset.outlined = ids.join(' ');
    this.scheduleLabels();
  }

  private fitSeq = 0;

  /**
   * Fit the camera to the polities drawn now among `ids` (a civilization's linked polities).
   * The borders of a new year may still be loading: tries again every 250 ms for 15 s.
   */
  fitPolities(ids: readonly string[], tries = 60) {
    const seq = ++this.fitSeq;
    const attempt = (left: number) => {
      if (this.destroyed || seq !== this.fitSeq) return;
      if (!this.ready || this.status === 'loading') {
        if (left > 0) setTimeout(() => attempt(left - 1), 250);
        return;
      }
      const want = new Set(ids);
      const year = this.year;
      // Those drawn now; else (the time is just outside their years) every loaded shape of them.
      const box = (anyYear: boolean) => {
        const b = [Infinity, Infinity, -Infinity, -Infinity];
        for (const src of ['pa', 'pb'] as const) {
          if (!this.map.getSource(src)) continue;
          for (const f of this.map.querySourceFeatures(src)) {
            const pr = f.properties as { p?: string; s?: number; e?: number };
            if (!pr.p || !want.has(pr.p)) continue;
            if (!anyYear && year !== null && (pr.s! > year || pr.e! < year)) continue;
            const walk = (c: unknown): void => {
              if (Array.isArray(c) && typeof c[0] === 'number') {
                const [x, y] = c as [number, number];
                b[0] = Math.min(b[0]!, x);
                b[1] = Math.min(b[1]!, y);
                b[2] = Math.max(b[2]!, x);
                b[3] = Math.max(b[3]!, y);
              } else if (Array.isArray(c)) c.forEach(walk);
            };
            if ('coordinates' in f.geometry) walk(f.geometry.coordinates);
          }
        }
        return b;
      };
      let b = box(false);
      if (!Number.isFinite(b[0])) b = box(true);
      if (!Number.isFinite(b[0])) {
        if (left > 0) setTimeout(() => attempt(left - 1), 250);
        return;
      }
      this.fitBounds(b as unknown as [number, number, number, number]);
      this.o.container.dataset.fitPolities = ids.join(' ');
    };
    attempt(tries);
  }

  private layers: Record<'empires' | 'cities' | 'routes', boolean> = {
    empires: true,
    cities: true,
    routes: false,
  };

  setLayer(layer: 'empires' | 'cities' | 'routes', on: boolean) {
    this.layers[layer] = on;
    if (this.ready) this.applyLayers();
    this.updateTrips();
  }

  private overlays: OverlayLayers | null = null;

  /** Routes and cities for the current year, zoom and view. */
  private updateOverlays() {
    if (!this.ready || !this.overlays) return;
    this.overlays.update({
      year: this.year,
      zoom: this.map.getZoom(),
      bounds: this.viewBounds(),
      layers: { routes: this.layers.routes, cities: this.layers.cities },
    });
  }

  private applyLayers() {
    const ids = {
      empires: [...EMPIRE_LAYERS, 'morph-fill', 'morph-line'],
      cities: ['capitals-dot'],
      routes: [],
    } as const;
    for (const [layer, on] of Object.entries(this.layers) as [
      'empires' | 'cities' | 'routes',
      boolean,
    ][]) {
      for (const id of ids[layer])
        this.map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
    }
    this.o.labels.style.display = this.layers.empires ? '' : 'none';
    this.o.onHover(null);
    this.updateOverlays();
  }

  private effectsLevel = 0;
  /**
   * Adaptive quality (lib/motion/adaptive.ts): 0 all effects, 1 no travellers, 2 no conquest
   * waves either, 3 no morphing either (snapshots still cross-fade).
   */
  setEffectsLevel(level: number) {
    this.effectsLevel = level;
    this.o.container.dataset.effectsLevel = String(level);
    this.o.container.dataset.effectsOff = ['travellers', 'waves', 'morph']
      .slice(0, level)
      .join(' ');
    this.fx?.setWaves(level < 2);
    this.updateTrips();
  }

  setReducedMotion(on: boolean) {
    this.o.reducedMotion = on;
    this.fx?.setEnabled(!on);
    this.updateTrips();
  }

  /** Fly to a point (a figure's capital), keeping at least regional zoom. Jumps under reduced motion. */
  flyTo(lon: number, lat: number) {
    const zoom = Math.max(this.map.getZoom(), 4);
    if (this.o.reducedMotion) this.map.jumpTo({ center: [lon, lat], zoom });
    else this.map.flyTo({ center: [lon, lat], zoom, duration: 1600, essential: false });
  }

  /** Fit a region ([west, south, east, north]). Jumps under reduced motion. */
  fitBounds(bbox: readonly [number, number, number, number]) {
    const bounds: [[number, number], [number, number]] = [
      [bbox[0], bbox[1]],
      [bbox[2], bbox[3]],
    ];
    this.map.fitBounds(bounds, {
      padding: 48,
      maxZoom: 6,
      duration: this.o.reducedMotion ? 0 : 1600,
      essential: false,
    });
  }

  /** Rivers under the polity lines, the modern border dashed on top (country view). */
  private addCountryLayers(iso: string) {
    const before = this.map.getLayer('pa-line-2') ? 'pa-line-2' : undefined;
    this.map.addSource('rivers', { type: 'geojson', data: '/data/base/rivers-50m.json' });
    this.map.addLayer(
      {
        id: 'rivers',
        type: 'line',
        source: 'rivers',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#6f9cc4',
          'line-opacity': 0.75,
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 0.6, 6, 1.6],
        },
      },
      before,
    );
    this.map.addSource('country-border', { type: 'geojson', data: `/data/countries/${iso}.json` });
    this.map.addLayer({
      id: 'country-border',
      type: 'line',
      source: 'country-border',
      paint: {
        'line-color': colors.parchment,
        'line-opacity': 0.9,
        'line-width': 1.2,
        'line-dasharray': [3, 2],
      },
    });
    // The open event's outline stays on top.
    if (this.map.getLayer('event-region-line')) this.map.moveLayer('event-region-line');
  }

  private ruling: string[] | null = null;

  /**
   * Country view: the polities ruling (part of) the country in gold, the main one (first)
   * strongest, all others faded. A paint change only when that list changes (never per frame).
   */
  setRuling(polities: string[]) {
    this.ruling = polities;
    this.paintPolities();
  }

  private islam: IslamFocus | null = null;

  /**
   * Islamic focus: Muslim-ruled polities (data/muslim_rule.json) in Islamic green with gold
   * borders, every other polity at 40% of its usual opacity, and the marked places (Mecca,
   * Medina, …) that exist now, as dots with labels. In the country view the ruling-polity
   * fill (setRuling) keeps priority; only the places are drawn there. `null` restores the map.
   */
  setIslamFocus(v: IslamFocus | null) {
    this.islam = v;
    if (!this.ready) return;
    this.paintPolities();
    const data: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: (v?.places ?? []).map((p) => ({
        type: 'Feature',
        properties: { id: p.id },
        geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
      })),
    };
    const src = this.map.getSource('focus-places') as maplibregl.GeoJSONSource | undefined;
    if (src) src.setData(data);
    else {
      this.map.addSource('focus-places', { type: 'geojson', data });
      this.map.addLayer({
        id: 'focus-places',
        type: 'circle',
        source: 'focus-places',
        paint: {
          'circle-radius': 4.5,
          'circle-color': colors.islamicGreen,
          'circle-stroke-color': colors.goldBright,
          'circle-stroke-width': 1.6,
        },
      });
    }
    this.scheduleLabels();
  }

  private early: EarlyPlace[] = [];

  /**
   * Early cultures, states and settlements in force now (lib/map/early.ts), a dot at each
   * sourced site: filled when the most certain record there is high, faint when medium, a ring
   * when low. Called only when the set changes.
   */
  setEarlyPlaces(places: EarlyPlace[]) {
    this.early = places;
    if (!this.ready) return;
    const data: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: places.map((p) => ({
        type: 'Feature',
        properties: { key: p.key, c: p.certainty },
        geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
      })),
    };
    const src = this.map.getSource('early-places') as maplibregl.GeoJSONSource | undefined;
    if (src) src.setData(data);
    else {
      this.map.addSource('early-places', { type: 'geojson', data });
      this.map.addLayer({
        id: 'early-places',
        type: 'circle',
        source: 'early-places',
        paint: {
          'circle-radius': 5,
          'circle-color': colors.terracotta,
          'circle-opacity': ['match', ['get', 'c'], 'high', 1, 'medium', 0.55, 0],
          'circle-stroke-color': colors.parchment,
          'circle-stroke-width': 1.5,
        },
      });
    }
    this.o.container.dataset.earlyPlaces = String(places.length);
  }

  private stars: ProphetStar[] = [];

  /**
   * Traditional locations of prophets (lib/map/prophetStars.ts): gold stars, an icon-only
   * symbol layer (no glyphs needed). Called only when the set of stars changes.
   */
  setProphetStars(stars: ProphetStar[]) {
    this.stars = stars;
    if (!this.ready) return;
    const data: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: stars.map((st) => ({
        type: 'Feature',
        properties: { key: st.key, c: st.place.certainty },
        geometry: { type: 'Point', coordinates: [st.place.lon, st.place.lat] },
      })),
    };
    const src = this.map.getSource('prophet-stars') as maplibregl.GeoJSONSource | undefined;
    if (src) src.setData(data);
    else {
      if (!this.map.hasImage('prophet-star'))
        this.map.addImage('prophet-star', starImage(), { pixelRatio: 2 });
      this.map.addSource('prophet-stars', { type: 'geojson', data });
      this.map.addLayer({
        id: 'prophet-stars',
        type: 'symbol',
        source: 'prophet-stars',
        layout: {
          'icon-image': 'prophet-star',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
          // Several prophets at one place (Mecca, Hebron, Jerusalem): one star drawn.
          'icon-size': 1,
        },
        // Tradition only (low certainty) a little fainter than places named in the Qur'an.
        paint: { 'icon-opacity': ['case', ['==', ['get', 'c'], 'low'], 0.8, 1] },
      });
    }
    this.o.container.dataset.prophetStars = String(stars.length);
  }

  /**
   * Polity fills and borders from the view's state, one place for all of it:
   *   country view (a non-empty ruling list): the polities ruling the country in gold, the main
   *     one 80%, the others in force 50%, every other polity 30%;
   *   Islamic focus: Muslim-ruled polities Islamic green 70% with gold borders, the others at
   *     40% of their usual opacity (fill 28%, borders 24%);
   *   otherwise: each polity's colour at 70%, parchment borders at 60%.
   * An empty ruling list means "not a country view" (the world map passes []).
   */
  private paintPolities() {
    if (!this.ready) return;
    const ruling = this.ruling ?? [];
    let fillColor: ExpressionSpecification | string = ['get', 'k'];
    let fillOpacity: ExpressionSpecification = ['*', 0.7, vis];
    let lineColor: ExpressionSpecification | string = colors.parchment;
    let lineOpacity: ExpressionSpecification = ['*', 0.6, vis];
    if (ruling.length) {
      const main: ExpressionSpecification = ['==', ['get', 'p'], ruling[0]!];
      const other: ExpressionSpecification = ['in', ['get', 'p'], ['literal', ruling.slice(1)]];
      fillColor = ['case', ['any', main, other], colors.gold, ['get', 'k']];
      fillOpacity = ['*', ['case', main, 0.8, other, 0.5, 0.3], vis];
    } else if (this.islam) {
      const m: ExpressionSpecification = ['in', ['get', 'p'], ['literal', this.islam.muslim]];
      fillColor = ['case', m, colors.islamicGreen, ['get', 'k']];
      fillOpacity = ['*', ['case', m, 0.7, 0.28], vis];
      lineColor = ['case', m, colors.gold, colors.parchment];
      lineOpacity = ['*', ['case', m, 0.95, 0.24], vis];
    }
    // For tests: which paint is on (an empty ruling list once left the world map at 30%).
    this.o.container.dataset.paint = ruling.length ? 'country' : this.islam ? 'islam' : 'default';
    for (const s of ['pa', 'pb'] as const) {
      this.map.setPaintProperty(`${s}-fill`, 'fill-color', fillColor);
      this.map.setPaintProperty(`${s}-fill`, 'fill-opacity', fillOpacity);
      for (const c of [2, 1, 0]) {
        this.map.setPaintProperty(`${s}-line-${c}`, 'line-color', lineColor);
        this.map.setPaintProperty(`${s}-line-${c}`, 'line-opacity', lineOpacity);
      }
    }
  }

  /** Outline a region (GeoJSON), or none. Kept until the map has loaded. */
  setRegion(region: GeoJSON.FeatureCollection | null) {
    this.region = region;
    const src = this.map.getSource('event-region') as maplibregl.GeoJSONSource | undefined;
    src?.setData(region ?? EMPTY);
  }

  /** The camera centre, [lon, lat] (for tests and the URL-less view state). */
  center(): [number, number] {
    const c = this.map.getCenter();
    return [c.lng, c.lat];
  }

  zoomBy(delta: number) {
    this.map.easeTo({ zoom: this.map.getZoom() + delta, duration: this.o.reducedMotion ? 0 : 250 });
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    cancelAnimationFrame(this.labelRaf);
    this.fx?.destroy();
    this.trips?.destroy();
    this.worker.terminate();
    for (const s of Object.values(this.slots)) if (s.url) URL.revokeObjectURL(s.url);
    this.map.remove();
    this.o.labels.replaceChildren();
  }

  /* ---------- loading ---------- */

  private scrubbing = false;
  private moving = false;

  private ask(req: DistributiveOmit<WorkerRequest, 'id'>): Promise<WorkerResponse> {
    const id = ++this.reqId;
    return new Promise((resolve) => {
      this.pending.set(id, resolve);
      this.worker.postMessage({ ...req, id } as WorkerRequest);
    });
  }

  private index(lod: number, century: number): Promise<IndexEntry[]> {
    const url = indexUrl(lod, century);
    let p = this.indexes.get(url);
    if (!p) {
      p = fetch(url).then((r) => (r.ok ? (r.json() as Promise<IndexEntry[]>) : []));
      this.indexes.set(url, p);
    }
    return p;
  }

  private viewBounds(): Bounds {
    const b = this.map.getBounds();
    return [
      Math.max(-180, b.getWest()),
      Math.max(-90, b.getSouth()),
      Math.min(180, b.getEast()),
      Math.min(90, b.getNorth()),
    ];
  }

  /** What the current year, zoom and view need: a key and the files. */
  private async need(year: number): Promise<{
    key: string;
    lod: number;
    urls: string[];
    range: [number, number];
    ids?: string[];
  } | null> {
    const m = this.manifest!;
    const lod = lodForZoom(m, this.map.getZoom());
    if (lod === 0) {
      const i = bucketIndex(m, year);
      if (i < 0) return null;
      const n = neighbourBucket(m, i, this.direction);
      // Prefetch only once the timeline has moved (there is a play direction).
      if (n >= 0 && this.moving) void this.ask({ type: 'prefetch', urls: [bucketUrl(m.lod0[n]!)] });
      const b = m.lod0[i]!;
      return { key: `0:${i}`, lod, urls: [bucketUrl(b)], range: [b[0], b[1]] };
    }
    // No detail files outside the border data's years (before 3400 BCE): nothing to fetch.
    if (!hasIndex(m, centuryOf(year))) return null;
    const entries = await this.index(lod, centuryOf(year));
    const next = centuryOf(year) + this.direction;
    if (this.moving && hasIndex(m, next)) void this.index(lod, next);
    const ids = snapshotsAt(entries, year, this.viewBounds()).map((e) => e[0]);
    if (!ids.length) return null;
    return {
      key: `${lod}:${[...ids].sort().join(',')}`,
      lod,
      urls: ids.map((id) => snapshotUrl(lod, id)),
      range: [year, year],
      ids,
    };
  }

  private async apply() {
    this.updateOverlays();
    if (!this.ready || !this.manifest || this.destroyed) return;
    const seq = ++this.applySeq;
    const year = this.year;
    const active = this.slots[this.active];
    const animate = !this.o.reducedMotion && !this.scrubbing;

    // Show what is already loaded at once (smooth scrubbing), then load what is missing.
    if (year === null) {
      this.showYear(active, null, false);
      return;
    }
    // Within the loaded files' years, show the change now; beyond them, keep the current
    // borders on screen until the next file is ready (no blank map while scrubbing).
    const inRange = !!active.range && active.range[0] <= year && year <= active.range[1];
    if (inRange) this.showYear(active, year, animate);

    const need = await this.need(year);
    if (seq !== this.applySeq || this.destroyed) return;
    if (!need) {
      this.showYear(active, year, false);
      if (!active.visible.size) this.setStatus('empty');
      return;
    }
    const covered =
      need.key === active.key ||
      (need.ids && active.lod === need.lod && need.ids.every((id) => active.props.has(id)));
    if (covered) {
      if (active.range && !(active.range[0] <= year && year <= active.range[1])) {
        active.range = [Math.min(active.range[0], year), Math.max(active.range[1], year)];
        this.showYear(active, year, animate);
      }
      this.setStatus('ready');
      return;
    }
    if (this.loadingKey === need.key) return;
    this.loadingKey = need.key;
    if (!active.key) this.setStatus('loading');

    const res = await this.ask({ type: 'load', urls: need.urls });
    if (this.loadingKey === need.key) this.loadingKey = null;
    if (this.destroyed || res.type !== 'loaded') {
      if (res.type === 'error') this.setStatus('error');
      return;
    }
    // A newer moment may need other files; keep this result only if it still helps.
    if (seq !== this.applySeq) {
      const latest = this.year === null ? null : await this.need(this.year);
      if (!latest || latest.key !== need.key) return;
    }
    await this.swapIn(need.key, need.lod, need.range, res.props, res.blob);
  }

  private async swapIn(
    key: string,
    lod: number,
    range: [number, number],
    props: PolityProps[],
    blob: Blob,
  ) {
    const next = this.slots[this.active === 'pa' ? 'pb' : 'pa'];
    const prev = this.slots[this.active];
    this.finishAnimation();
    this.map.removeFeatureState({ source: next.name });
    // Revoke the slot's previous file later: during Play a newer file can replace it before
    // MapLibre has fetched it, and an immediate revoke made that fetch fail (console errors).
    if (next.url) {
      const old = next.url;
      setTimeout(() => URL.revokeObjectURL(old), 10_000);
    }
    next.url = URL.createObjectURL(blob);
    next.key = key;
    next.lod = lod;
    next.range = range;
    next.props = new Map(props.map((p) => [p.id, p]));
    next.visible = new Set();
    (this.map.getSource(next.name) as GeoJSONSource).setData(next.url);
    await this.sourceReady(next.name);
    if (this.destroyed || next.key !== key) return;

    const year = this.year;
    const want = year === null ? new Set<string>() : this.idsAt(next, year);
    const animate = !this.o.reducedMotion && !this.scrubbing && prev.key !== null;
    // Snapshots in both sets switch source in the same frame (no flicker); the rest fade.
    for (const id of want) {
      if (prev.visible.has(id) || !animate) this.state(next.name, id, 1);
    }
    for (const id of prev.visible) if (want.has(id) || !animate) this.state(prev.name, id, 0);
    const entering = [...want].filter((id) => !prev.visible.has(id));
    const exiting = [...prev.visible].filter((id) => !want.has(id));
    next.visible = want;
    this.active = next.name;
    if (animate) await this.transition(next, entering, prev, exiting);
    prev.visible = new Set();
    this.setStatus(want.size ? 'ready' : 'empty');
    this.emit();
  }

  /** Resolves when MapLibre has parsed the new data and loaded its tiles. */
  private sourceReady(name: SlotName): Promise<void> {
    return new Promise((resolve) => {
      let gotContent = false;
      const done = () => {
        this.map.off('sourcedata', onData);
        this.map.off('idle', onIdle);
        clearTimeout(timer);
        resolve();
      };
      const onData = (e: maplibregl.MapSourceDataEvent) => {
        if (e.sourceId !== name) return;
        if (e.sourceDataType === 'content' || e.sourceDataType === 'metadata') gotContent = true;
        if (gotContent && this.map.isSourceLoaded(name)) done();
      };
      const onIdle = () => {
        if (gotContent) done();
      };
      const timer = setTimeout(done, 4000);
      this.map.on('sourcedata', onData);
      this.map.on('idle', onIdle);
    });
  }

  /* ---------- showing a year ---------- */

  private idsAt(slot: Slot, year: number): Set<string> {
    const out = new Set<string>();
    for (const p of slot.props.values()) if (p.s <= year && year <= p.e) out.add(p.id);
    return out;
  }

  private state(source: SlotName, id: string, v: number) {
    this.map.setFeatureState({ source, id }, { v });
  }

  private showYear(slot: Slot, year: number | null, animate: boolean) {
    // Nothing loaded yet (the page opened in deep time): still publish the view, so the map
    // reports 'empty' rather than staying 'loading'.
    if (!slot.key) {
      this.emit();
      return;
    }
    const want = year === null ? new Set<string>() : this.idsAt(slot, year);
    const entering = [...want].filter((id) => !slot.visible.has(id));
    const exiting = [...slot.visible].filter((id) => !want.has(id));
    if (!entering.length && !exiting.length) {
      this.emit();
      return;
    }
    this.finishAnimation();
    slot.visible = want;
    if (animate) void this.transition(slot, entering, slot, exiting);
    else {
      for (const id of entering) this.state(slot.name, id, 1);
      for (const id of exiting) this.state(slot.name, id, 0);
    }
    if (want.size) this.setStatus('ready');
    this.emit();
  }

  /** Cross-fade (and morph where simple) entering and exiting snapshots over 300 ms. */
  private async transition(into: Slot, entering: string[], from: Slot, exiting: string[]) {
    // Pair one exiting and one entering snapshot of the same polity: candidates to morph.
    const byPolity = (slot: Slot, ids: string[]) => {
      const m = new Map<string, string[]>();
      for (const id of ids) {
        const p = slot.props.get(id)?.p;
        if (p) (m.get(p) ?? m.set(p, []).get(p))!.push(id);
      }
      return m;
    };
    const ins = byPolity(into, entering);
    const outs = byPolity(from, exiting);
    const pairs: [string, string, number][] = [];
    for (const [p, a] of outs) {
      const b = ins.get(p);
      if (a.length === 1 && b?.length === 1)
        pairs.push([a[0]!, b[0]!, Math.floor(into.props.get(b[0]!)!.s / 100)]);
    }
    const morphs: typeof this.morphs = [];
    if (pairs.length && this.effectsLevel < 3) {
      const res = await Promise.race([
        this.ask({
          type: 'morph',
          pairs,
          points: MORPH_POINTS,
          planBase: `${GEO_BASE}/morph/lod${into.lod}`,
        }),
        new Promise<null>((r) => setTimeout(() => r(null), 80)),
      ]);
      if (res?.type === 'morph')
        for (const [a, b, parts] of res.rings) {
          const p = into.props.get(b)!.p;
          morphs.push({ to: b, parts, k: colors[this.o.meta.polities[p]?.[2] ?? 'bronze'] });
          this.state(from.name, a, 0);
          exiting.splice(exiting.indexOf(a), 1);
          entering.splice(entering.indexOf(b), 1);
          this.state(into.name, b, 0);
        }
    }
    this.finishAnimation();
    this.tweens = [
      ...entering.map((id) => ({ slot: into.name, id, from: 0, to: 1 })),
      ...exiting.map((id) => ({ slot: from.name, id, from: 1, to: 0 })),
    ];
    this.morphs = morphs;
    for (const m of morphs) this.tweens.push({ slot: into.name, id: m.to, from: 0, to: 0 });
    this.animStart = performance.now();
    return new Promise<void>((resolve) => {
      const step = (now: number) => {
        const t = Math.min(1, (now - this.animStart) / DURATION.base);
        this.frame(ease(t), t === 1);
        if (t < 1 && this.tweens.length) this.raf = requestAnimationFrame(step);
        else resolve();
      };
      this.raf = requestAnimationFrame(step);
      this.resolveAnim = resolve;
    });
  }

  private resolveAnim: (() => void) | null = null;

  private frame(t: number, last: boolean) {
    for (const tw of this.tweens) this.state(tw.slot, tw.id, tw.from + (tw.to - tw.from) * t);
    const src = this.map.getSource('morph') as GeoJSONSource | undefined;
    if (this.morphs.length && src) {
      if (last) {
        for (const m of this.morphs) this.state(this.active, m.to, 1);
        src.setData(EMPTY);
      } else
        src.setData({
          type: 'FeatureCollection',
          features: this.morphs.map((m) => ({
            type: 'Feature',
            properties: { k: m.k },
            geometry: {
              type: 'MultiPolygon',
              coordinates: m.parts.map(([pa, pb]) => {
                const ring: number[][] = [];
                for (let k = 0; k < pa.length; k += 2)
                  ring.push([
                    pa[k]! + (pb[k]! - pa[k]!) * t,
                    pa[k + 1]! + (pb[k + 1]! - pa[k + 1]!) * t,
                  ]);
                ring.push(ring[0]!);
                return [ring];
              }),
            },
          })),
        });
    }
    if (last) {
      this.tweens = [];
      this.morphs = [];
    }
  }

  private finishAnimation() {
    if (!this.tweens.length && !this.morphs.length) return;
    cancelAnimationFrame(this.raf);
    this.frame(1, true);
    this.resolveAnim?.();
    this.resolveAnim = null;
  }

  /* ---------- view, labels, hover ---------- */

  private setStatus(s: MapStatus) {
    if (this.status === s) return;
    this.status = s;
    this.emit();
  }

  private shown(): PolityProps[] {
    const slot = this.slots[this.active];
    const best = new Map<string, PolityProps>();
    for (const id of slot.visible) {
      const p = slot.props.get(id);
      if (p && (best.get(p.p)?.a ?? -1) < p.a) best.set(p.p, p);
    }
    return [...best.values()].sort((a, b) => b.a - a.a);
  }

  private emitQueued = false;
  private lastViewKey = '';

  /**
   * Publish the view once per task, after the current store update has finished (the year
   * arrives from a store listener; updating React state inside it would nest updates).
   */
  private emit() {
    if (this.emitQueued || this.destroyed) return;
    this.emitQueued = true;
    setTimeout(() => {
      this.emitQueued = false;
      if (this.destroyed) return;
      const shown = this.shown();
      this.updateCapitals(shown);
      if (this.ready) {
        const fx = this.effects();
        fx.onShown(shown, this.year, this.scrubbing);
        const box = this.o.container.dataset;
        if (box.fxWaves !== String(fx.wavesStarted)) box.fxWaves = String(fx.wavesStarted);
        if (box.fxDrifts !== String(fx.drifts)) box.fxDrifts = String(fx.drifts);
      }
      this.scheduleLabels();
      const status = this.year === null ? 'empty' : this.status;
      // A click made before the map could answer it: replayed at the same point once the first
      // borders are drawn (queryRenderedFeatures needs them rendered: the next idle).
      const pending = this.pendingClick;
      if (pending && this.ready && status !== 'loading') {
        this.pendingClick = null;
        this.map.once('idle', () => this.answer(pending.x, pending.y));
      }
      const key = `${this.year}|${status}|${shown.map((p) => p.id).join(',')}`;
      if (key === this.lastViewKey) return;
      this.lastViewKey = key;
      this.o.onView({
        year: this.year,
        status,
        shown,
        firstYear: this.manifest?.lod0[0]?.[0] ?? null,
      });
    }, 0);
  }

  private updateCapitals(shown: PolityProps[]) {
    const year = this.year;
    const feats: GeoJSON.Feature[] = [];
    if (year !== null)
      for (const p of shown) {
        const meta = this.o.meta.polities[p.p];
        if (!meta) continue;
        const caps: CapitalTuple[] = [];
        for (const c of capitalsAt(meta, year)) if (!caps.some((d) => near(c, d))) caps.push(c);
        caps.forEach((c, i) =>
          feats.push({
            type: 'Feature',
            properties: { polity: p.p, i },
            geometry: { type: 'Point', coordinates: [c[2], c[3]] },
          }),
        );
      }
    const key = feats.map((f) => `${f.properties!.polity}${f.properties!.i}`).join('|') + year;
    if (key === this.capitalsKey || !this.ready) return;
    this.capitalsKey = key;
    (this.map.getSource('capitals') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: feats,
    });
  }

  private scheduleLabels() {
    if (this.labelRaf) return;
    this.labelRaf = requestAnimationFrame(() => {
      this.labelRaf = 0;
      this.layoutLabels();
    });
  }

  private font(lang: 'en' | 'ar', size: number) {
    const css = getComputedStyle(document.documentElement);
    const fam =
      lang === 'en'
        ? css.getPropertyValue('--font-cinzel')
        : size >= 20
          ? css.getPropertyValue('--font-reem-kufi')
          : css.getPropertyValue('--font-amiri');
    return `${lang === 'en' ? 600 : 400} ${size}px ${fam || 'serif'}`;
  }

  private textWidth(text: string, lang: 'en' | 'ar', size: number) {
    const k = `${lang}${size}${text}`;
    let w = this.textWidths.get(k);
    if (w === undefined) {
      this.measure.font = this.font(lang, size);
      w = this.measure.measureText(text).width + (lang === 'en' ? 0.08 * size * text.length : 0);
      this.textWidths.set(k, w);
    }
    return w;
  }

  private layoutLabels() {
    if (!this.ready || this.destroyed) return;
    const { clientWidth: width, clientHeight: height } = this.o.container;
    const zoom = this.map.getZoom();
    const pxPerDeg = (512 * 2 ** zoom) / 360;
    const cands: (LabelCandidate & { text: string; lang: 'en' | 'ar'; size: number })[] = [];
    for (const p of this.shown()) {
      if (p.lx === null || p.ly === null) continue;
      const extent = (Math.sqrt(p.a) / 111) * pxPerDeg;
      if (extent < 28 && p.p !== this.selected) continue;
      const meta = this.o.meta.polities[p.p];
      if (!meta) continue;
      const ar = this.o.locale === 'ar' ? meta[1] : null;
      const lang = ar ? 'ar' : 'en';
      const text = ar ?? meta[0].toUpperCase();
      const size = extent > 140 ? 20 : 14;
      const pt = this.map.project([p.lx, p.ly]);
      cands.push({
        id: p.p,
        x: pt.x,
        y: pt.y,
        width: this.textWidth(text, lang, size) + 4,
        height: size * (lang === 'ar' ? 1.8 : 1.3),
        priority: p.p === this.selected ? Infinity : p.a,
        text,
        lang,
        size,
      });
    }
    // Islamic focus: the marked places, above every polity name, just over their dot.
    for (const p of this.islam?.places ?? []) {
      const lang = this.o.locale === 'ar' ? 'ar' : 'en';
      const text = lang === 'ar' ? p.ar : p.en;
      const pt = this.map.project([p.lon, p.lat]);
      const h = 14 * (lang === 'ar' ? 1.8 : 1.3);
      cands.push({
        id: `place:${p.id}`,
        x: pt.x,
        y: pt.y - h / 2 - 6,
        width: this.textWidth(text, lang, 14) + 4,
        height: h,
        priority: Number.MAX_SAFE_INTEGER,
        text,
        lang,
        size: 14,
      });
    }
    const placed = placeLabels(cands, { width, height });
    const keep = new Set<string>();
    for (const l of placed) {
      const c = l as (typeof cands)[number] & typeof l;
      keep.add(l.id);
      let el = this.labelEls.get(l.id);
      if (!el) {
        el = document.createElement('span');
        el.className = 'map-label';
        el.setAttribute('aria-hidden', 'true');
        this.o.labels.appendChild(el);
        this.labelEls.set(l.id, el);
      }
      if (el.textContent !== c.text) el.textContent = c.text;
      el.lang = c.lang;
      el.dataset.size = c.size >= 20 ? 'lg' : 'sm';
      el.dataset.selected = l.id === this.selected ? 'true' : 'false';
      if (l.id.startsWith('place:')) el.dataset.place = l.id.slice(6);
      el.style.transform = `translate(${Math.round(l.left)}px, ${Math.round(l.top)}px)`;
    }
    for (const [id, el] of this.labelEls)
      if (!keep.has(id)) {
        el.remove();
        this.labelEls.delete(id);
      }
  }

  /** A layer that exists and is shown (a pointer can move before the style has loaded). */
  private layerShown(id: string): boolean {
    return !!this.map.getLayer(id) && this.map.getLayoutProperty(id, 'visibility') !== 'none';
  }

  private hit(e: MapMouseEvent, overlays = true): MapHover | null {
    if (!this.ready || this.destroyed) return null;
    const { x, y } = e.point;
    if (this.islam?.places.length && this.map.getLayer('focus-places')) {
      const f = this.map.queryRenderedFeatures(
        [
          [x - 6, y - 6],
          [x + 6, y + 6],
        ],
        { layers: ['focus-places'] },
      )[0];
      const place = f && this.islam.places.find((p) => p.id === f.properties.id);
      if (place) return { kind: 'focus-place', x, y, place };
    }
    if (this.early.length && this.map.getLayer('early-places')) {
      const f = this.map.queryRenderedFeatures(
        [
          [x - 7, y - 7],
          [x + 7, y + 7],
        ],
        { layers: ['early-places'] },
      )[0];
      const place = f && this.early.find((p) => p.key === f.properties.key);
      if (place) return { kind: 'early-place', x, y, place };
    }
    // A star on a marked Islamic place (Muhammad's at Mecca and Medina) leaves the hover to
    // the place, whose tooltip has its name then; the star stays in the screen-reader list.
    if (this.stars.length && this.map.getLayer('prophet-stars')) {
      const f = this.map.queryRenderedFeatures(
        [
          [x - 8, y - 8],
          [x + 8, y + 8],
        ],
        { layers: ['prophet-stars'] },
      )[0];
      const star = f && this.stars.find((st) => st.key === f.properties.key);
      if (star) return { kind: 'prophet-star', x, y, star };
    }
    if (this.layerShown('capitals-dot') && this.year !== null) {
      const c = this.map.queryRenderedFeatures(
        [
          [x - 4, y - 4],
          [x + 4, y + 4],
        ],
        { layers: ['capitals-dot'] },
      )[0];
      if (c) {
        const polity = String(c.properties.polity);
        const meta = this.o.meta.polities[polity];
        const caps = meta ? capitalsAt(meta, this.year) : [];
        const cap = caps.filter((a, i) => !caps.slice(0, i).some((b) => near(a, b)))[
          Number(c.properties.i)
        ];
        if (cap) return { kind: 'capital', x, y, polity, capital: cap };
      }
    }
    const o = overlays && this.year !== null ? this.overlays?.hit(e.point) : null;
    if (o) return { ...o, x, y } as MapHover;
    const slot = this.slots[this.active];
    if (!this.layerShown(`${slot.name}-fill`)) return null;
    // [x, y], not e.point: a click replayed by answer() carries a plain {x, y}, which
    // queryRenderedFeatures does not read as a point (it returned polities elsewhere on the map).
    const feats = this.map.queryRenderedFeatures([x, y], { layers: [`${slot.name}-fill`] });
    for (const f of feats) {
      const p = slot.props.get(String(f.properties.id));
      if (p && slot.visible.has(p.id)) return { kind: 'polity', x, y, props: p };
    }
    return null;
  }

  private hover(e: MapMouseEvent) {
    const h = this.hit(e);
    this.map.getCanvas().style.cursor = h ? 'pointer' : '';
    this.o.onHover(h);
  }

  private click(e: MapMouseEvent) {
    if (this.destroyed) return;
    if (!this.ready || this.status === 'loading' || this.pendingClick) {
      this.pendingClick = { x: e.point.x, y: e.point.y };
      this.emit();
      return;
    }
    this.answer(e.point.x, e.point.y);
  }

  private answer(x: number, y: number) {
    if (this.destroyed) return;
    const h = this.hit({ point: { x, y } } as MapMouseEvent);
    // Roads are not selections: a click on one changes nothing.
    if (h?.kind === 'route') return;
    const p = h?.kind === 'polity' ? h.props.p : h?.kind === 'capital' ? h.polity : null;
    // A second click on the selected polity clears it.
    this.o.onSelect(p && p === this.selected ? null : h);
  }

  /**
   * A click at a point of the map box (CSS px): the picture shown before MapLibre had loaded
   * uses the same camera, so a click on it is replayed here once the map is ready.
   */
  clickAt(x: number, y: number) {
    this.click({ point: { x, y } } as MapMouseEvent);
  }
}
