/**
 * Travellers on the sourced roads (phase 12): deck.gl TripsLayer over MapLibre
 * (MapLibreOverlay, its own canvas), glowing trails in bright gold. Loaded with a dynamic
 * import only when the Roads layer is on and motion is enabled, so deck.gl is never in a
 * page's first-load JS. Uses the overview route packs only (lib/map/trips.ts), never a
 * dataset turned off by a flag (DISABLED_SOURCES: al-Ṯurayyā unless ENABLE_ALTHURAYYA).
 */
import { MapLibreOverlay } from '@deck.gl/maplibre';
import { TripsLayer } from '@deck.gl/geo-layers';
import type maplibregl from 'maplibre-gl';
import { OVERLAY_BASE } from '@/lib/data/cdn';
import { DISABLED_SOURCES } from '@/lib/flags';
import { buildTrips, linesAt, TRIP_DEFAULTS, type Trip } from '@/lib/map/trips';

interface PackMeta {
  id: string;
  kind: string;
  url: string;
  s: number;
  e: number;
  minzoom: number;
  sources: string[];
}
type RouteFeature = Parameters<typeof linesAt>[0][number];

const GOLD: [number, number, number] = [240, 212, 138];
const TRAIL = 3.2;
/** Core of each traveller: near-white parchment, so trails read apart from the gold roads. */
const CORE: [number, number, number] = [255, 244, 214];

export class TripsFx {
  private overlay: MapLibreOverlay | null = null;
  private packs: Promise<{ meta: PackMeta; features: RouteFeature[] }[]>;
  private trips: Trip[] = [];
  private key = '';
  private raf = 0;
  private t0 = performance.now();
  private on = false;
  /** For tests: travellers currently drawn (data-trips on the map element). */
  count = 0;

  constructor(
    private map: maplibregl.Map,
    private onCount: (n: number) => void,
  ) {
    this.packs = fetch(`${OVERLAY_BASE}/manifest.json`)
      .then((r) => (r.ok ? r.json() : { packs: [] }))
      .then((m: { packs: PackMeta[] }) =>
        Promise.all(
          m.packs
            .filter(
              (p) =>
                p.kind === 'routes' &&
                p.minzoom === 0 &&
                !p.sources.some((s) => DISABLED_SOURCES.has(s)),
            )
            .map((meta) =>
              fetch(meta.url.replace(/^\/data\/overlays/, OVERLAY_BASE))
                .then((r) => (r.ok ? r.json() : { features: [] }))
                .then((fc: { features: RouteFeature[] }) => ({ meta, features: fc.features })),
            ),
        ),
      )
      .catch(() => []);
  }

  /** Show travellers for `year` (or none). */
  async update(year: number | null, show: boolean) {
    if (!show || year === null) return this.stop();
    const packs = (await this.packs).filter((p) => p.meta.s <= year && year <= p.meta.e);
    const lines = packs.flatMap((p) => linesAt(p.features, year));
    const key = `${packs.map((p) => p.meta.id).join(',')}|${lines.length}`;
    if (key !== this.key) {
      this.key = key;
      this.trips = buildTrips(lines);
    }
    if (!this.trips.length) return this.stop();
    if (!this.overlay) {
      this.overlay = new MapLibreOverlay({ interleaved: false, layers: [] });
      this.map.addControl(this.overlay as unknown as maplibregl.IControl);
    }
    this.count = this.trips.length;
    this.onCount(this.count);
    if (!this.on) {
      this.on = true;
      this.raf = requestAnimationFrame(this.frame);
    }
  }

  private frame = (now: number) => {
    if (!this.on || !this.overlay) return;
    const time =
      ((((now - this.t0) / 1000) % TRIP_DEFAULTS.loop) + TRIP_DEFAULTS.loop) % TRIP_DEFAULTS.loop;
    const common = {
      data: this.trips,
      getPath: (d: Trip) => d.path,
      getTimestamps: (d: Trip) => d.timestamps,
      fadeTrail: true,
      trailLength: TRAIL,
      currentTime: time,
      capRounded: true,
      jointRounded: true,
      updateTriggers: { getPath: this.key },
    };
    this.overlay.setProps({
      layers: [
        // Glow: a wide faint trail under the bright one.
        new TripsLayer<Trip>({
          ...common,
          id: 'trips-glow',
          getColor: [...GOLD, 120],
          widthMinPixels: 10,
        }),
        new TripsLayer<Trip>({
          ...common,
          id: 'trips',
          getColor: [...CORE, 255],
          widthMinPixels: 3,
        }),
      ],
    });
    this.raf = requestAnimationFrame(this.frame);
  };

  stop() {
    this.on = false;
    cancelAnimationFrame(this.raf);
    this.overlay?.setProps({ layers: [] });
    if (this.count) {
      this.count = 0;
      this.onCount(0);
    }
  }

  destroy() {
    this.stop();
    if (this.overlay) this.map.removeControl(this.overlay as unknown as maplibregl.IControl);
    this.overlay = null;
  }
}
