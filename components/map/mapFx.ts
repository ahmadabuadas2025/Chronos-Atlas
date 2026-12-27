/**
 * Map motion effects (phase 12), the drawing part. Runs only while motion is enabled
 * (lib/motion/settings.ts: the Animations toggle and not prefers-reduced-motion).
 *
 * - Camera drift: during Play, ease slowly towards the largest area gained or lost
 *   (lib/map/motionFx.ts). Stops for the rest of the play once the user moves the map.
 * - Conquest waves: a radial ink spread from the capital (from the data, never guessed) of a
 *   polity that gained area between two snapshots. Drawn on one canvas above the map, only
 *   while a wave is running; positions are re-projected each frame so waves follow the camera.
 */
import type maplibregl from 'maplibre-gl';
import {
  areaChanges,
  driftTarget,
  waveCandidates,
  waveRadius,
  type ShownPolity,
} from '@/lib/map/motionFx';

const WAVE_MS = 1600;
const MAX_WAVES = 12;
const DRIFT_EVERY_MS = 1200;
const DRIFT_MS = 2600;
const DRIFT_SHARE = 0.3;

interface Wave {
  lon: number;
  lat: number;
  /** Where the gained land is, for the radius. */
  tlon: number;
  tlat: number;
  color: string;
  start: number;
  seed: number;
}

export interface MapFxOptions {
  capitalOf: (polity: string, year: number) => [number, number] | null;
  colorOf: (polity: string) => string;
  /** Country view: the camera stays on the country. */
  fixedCamera: boolean;
}

export class MapFx {
  private enabled = false;
  private playing = false;
  private userMoved = false;
  private prev = new Map<string, ShownPolity>();
  private prevYear: number | null = null;
  private waves: Wave[] = [];
  private canvas: HTMLCanvasElement | null = null;
  private raf = 0;
  private lastDrift = 0;
  /** Counts, for tests (data-fx-waves / data-fx-drifts on the map element). */
  wavesStarted = 0;
  drifts = 0;

  constructor(
    private map: maplibregl.Map,
    private o: MapFxOptions,
  ) {
    const stop = (e: { originalEvent?: unknown }) => {
      if (e.originalEvent) this.userMoved = true;
    };
    map.on('dragstart', stop);
    map.on('zoomstart', stop);
    map.on('rotatestart', stop);
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (!on) this.clearWaves();
  }

  private wavesOn = true;
  /** Conquest waves alone (adaptive quality turns them off before morphing). */
  setWaves(on: boolean) {
    this.wavesOn = on;
    if (!on) this.clearWaves();
  }

  setPlaying(on: boolean) {
    if (on && !this.playing) this.userMoved = false;
    this.playing = on;
  }

  /** Called with what the map shows after each change of the year (or of the loaded files). */
  onShown(shown: readonly ShownPolity[], year: number | null, scrubbing: boolean) {
    const next = new Map(shown.map((s) => [s.p, s]));
    const prevYear = this.prevYear;
    const prev = this.prev;
    this.prev = next;
    this.prevYear = year;
    // Only a change of the year counts (not a zoom level swap), and never while scrubbing.
    if (!this.enabled || year === null || prevYear === null || year === prevYear || scrubbing)
      return;
    const changes = areaChanges(prev, shown);
    if (!changes.length) return;

    const now = performance.now();
    if (
      this.playing &&
      !this.userMoved &&
      !this.o.fixedCamera &&
      now - this.lastDrift > DRIFT_EVERY_MS
    ) {
      const t = driftTarget(changes);
      if (t) {
        this.lastDrift = now;
        this.drifts++;
        const c = this.map.getCenter();
        let dLon = t.lon! - c.lng;
        if (dLon > 180) dLon -= 360;
        if (dLon < -180) dLon += 360;
        this.map.easeTo({
          center: [c.lng + dLon * DRIFT_SHARE, c.lat + (t.lat! - c.lat) * DRIFT_SHARE],
          duration: DRIFT_MS,
          easing: (u) => u * (2 - u),
          essential: false,
        });
      }
    }

    if (!this.wavesOn) return;
    for (const w of waveCandidates(changes)) {
      const cap = this.o.capitalOf(w.polity, year);
      if (!cap || w.lon === null || w.lat === null) continue;
      this.waves.push({
        lon: cap[0],
        lat: cap[1],
        tlon: w.lon,
        tlat: w.lat,
        color: this.o.colorOf(w.polity),
        start: now,
        seed: (this.wavesStarted * 2.399) % (Math.PI * 2),
      });
      this.wavesStarted++;
    }
    if (this.waves.length > MAX_WAVES) this.waves.splice(0, this.waves.length - MAX_WAVES);
    if (this.waves.length && !this.raf) this.raf = requestAnimationFrame(this.draw);
  }

  private ensureCanvas(): CanvasRenderingContext2D | null {
    const box = this.map.getContainer();
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.canvas.setAttribute('aria-hidden', 'true');
      this.canvas.dataset.testid = 'map-waves';
      Object.assign(this.canvas.style, {
        position: 'absolute',
        inset: '0',
        pointerEvents: 'none',
        zIndex: '1',
      });
      box.appendChild(this.canvas);
    }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(box.clientWidth * dpr);
    const h = Math.round(box.clientHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.canvas.style.width = `${box.clientWidth}px`;
      this.canvas.style.height = `${box.clientHeight}px`;
    }
    const ctx = this.canvas.getContext('2d');
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  private draw = (now: number) => {
    this.raf = 0;
    const ctx = this.ensureCanvas();
    if (!ctx || !this.canvas) return;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.waves = this.waves.filter((w) => now - w.start < WAVE_MS);
    for (const w of this.waves) {
      const u = (now - w.start) / WAVE_MS;
      const c = this.map.project([w.lon, w.lat]);
      const t = this.map.project([w.tlon, w.tlat]);
      const max = Math.max(48, Math.min(220, Math.hypot(t.x - c.x, t.y - c.y) * 1.5 + 32));
      ctx.beginPath();
      for (let k = 0; k <= 48; k++) {
        const ang = (k / 48) * Math.PI * 2;
        const r = waveRadius(u, max, ang, w.seed);
        const x = c.x + Math.cos(ang) * r;
        const y = c.y + Math.sin(ang) * r;
        if (k) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      const fade = 1 - u;
      ctx.globalAlpha = 0.26 * fade;
      ctx.fillStyle = w.color;
      ctx.fill();
      ctx.globalAlpha = 0.85 * fade;
      ctx.lineWidth = 2;
      ctx.strokeStyle = w.color;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (this.waves.length) this.raf = requestAnimationFrame(this.draw);
  };

  private clearWaves() {
    this.waves = [];
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (this.canvas)
      this.canvas.getContext('2d')?.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  destroy() {
    this.clearWaves();
    this.canvas?.remove();
    this.canvas = null;
  }
}
