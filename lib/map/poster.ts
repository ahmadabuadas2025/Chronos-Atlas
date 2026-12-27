/**
 * The map as a picture (phase 14): the borders in force at a moment, drawn as SVG with the
 * live map's style (components/map/controller.ts), shown until MapLibre has loaded. Pure.
 *
 * Coordinates are Web Mercator "world units" like MapLibre's: the world is 512 × 512 at zoom
 * 0, so at zoom z one unit is 2^z CSS pixels. Line widths and dashes are given in pixels at the
 * zoom the picture is drawn for (`zoom`) and converted to units, so the picture placed with
 * `posterPlacement` lines up with the live map pixel for pixel. `cameraFor` is the one camera
 * both use (the controller opens MapLibre on it).
 */
import { colors } from '@/lib/design/tokens';
import { capitalsAt, type CapitalTuple, type MapMeta } from './meta';
import type { PolityFeature, PolityProps } from './geoCodec';

export const WORLD = 512;
const MAX_LAT = 85.051129;
export const MIN_ZOOM = 0.8;
export const MAX_ZOOM = 7;
/** World view camera (the Middle East). */
export const WORLD_CAMERA = { lon: 45, lat: 32, zoom: 1.4 } as const;
/** Padding of the country view's fit (px). */
export const COUNTRY_PADDING = 32;

export interface Camera {
  lon: number;
  lat: number;
  zoom: number;
}

export const mercX = (lon: number) => ((lon + 180) / 360) * WORLD;
export function mercY(lat: number): number {
  const l = Math.max(-MAX_LAT, Math.min(MAX_LAT, lat));
  return (
    ((180 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (l * Math.PI) / 360))) / 360) * WORLD
  );
}
const latFromY = (y: number) =>
  (360 / Math.PI) * Math.atan(Math.exp(((180 - (y / WORLD) * 360) * Math.PI) / 180)) - 90;

/**
 * The opening camera: the world view's fixed one, or the country's bbox fitted into the
 * container with `COUNTRY_PADDING` (MapLibre's cameraForBounds: the zoom where the bbox's
 * Mercator extent fills the padded box, centred on the extent's middle).
 */
export function cameraFor(
  country: { bbox: readonly [number, number, number, number] } | null,
  width: number,
  height: number,
): Camera {
  if (!country) return { ...WORLD_CAMERA };
  const [w, s, e, n] = country.bbox;
  const x0 = mercX(w);
  const x1 = mercX(e);
  const y0 = mercY(n);
  const y1 = mercY(s);
  const fit = Math.min(
    (width - COUNTRY_PADDING * 2) / Math.max(1e-9, x1 - x0),
    (height - COUNTRY_PADDING * 2) / Math.max(1e-9, y1 - y0),
  );
  const zoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.log2(Math.max(fit, 1e-9))));
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return { lon: (cx / WORLD) * 360 - 180, lat: latFromY(cy), zoom };
}

/** Where to place the picture (its full world square) in a container, in CSS px. */
export function posterPlacement(camera: Camera, width: number, height: number) {
  const k = 2 ** camera.zoom;
  const size = WORLD * k;
  return {
    left: width / 2 - mercX(camera.lon) * k,
    top: height / 2 - mercY(camera.lat) * k,
    size,
  };
}

/** Zoom steps the pictures are drawn for (line widths change little within a quarter). */
export const posterZoom = (zoom: number) => Math.round(zoom * 4) / 4;

/** Part of the world square a picture covers, in world units (0 … WORLD). */
export interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The world view's picture is the whole world square. A country's picture is the area around
 * the country: enough for any map box between 2.4:1 wide and 1:2 tall (the camera fits the
 * country into the box, so the box shows more of the other direction), plus the padding.
 * Independent of the zoom, so the page can place it before it knows the box.
 */
export function posterCrop(
  country: { bbox: readonly [number, number, number, number] } | null,
  variant: PosterVariant = 'wide',
): Crop {
  const clamp = (v: number, size: number) => Math.min(WORLD - size, Math.max(0, v));
  const around = (cx: number, cy: number, cw: number, ch: number): Crop => {
    const w = Math.min(WORLD, cw);
    const h = Math.min(WORLD, ch);
    return { x: clamp(cx - w / 2, w), y: clamp(cy - h / 2, h), w, h };
  };
  if (!country) {
    if (variant === 'wide') return { x: 0, y: 0, w: WORLD, h: WORLD };
    const k = 2 ** WORLD_CAMERA.zoom;
    return around(
      mercX(WORLD_CAMERA.lon),
      mercY(WORLD_CAMERA.lat),
      PHONE_BOX[0] / k,
      PHONE_BOX[1] / k,
    );
  }
  const [w, s, e, n] = country.bbox;
  const dx = mercX(e) - mercX(w);
  const dy = mercY(s) - mercY(n);
  // Box shapes covered: wide from 1:2 to 2.4:1, phone from 0.7:1 to 1.35:1.
  const [tall, wide] = variant === 'wide' ? [0.5, 2.4] : [0.7, 1.35];
  return around(
    (mercX(w) + mercX(e)) / 2,
    (mercY(n) + mercY(s)) / 2,
    Math.max(dx, wide * dy) * 1.3,
    Math.max(dy, dx / tall) * 1.3,
  );
}

/**
 * The picture for phones (viewport ≤ PHONE_MAX_VW): a map box up to PHONE_BOX CSS px (the map
 * is the viewport width less 34 px, 446 px tall there), so a few hundred kilobytes of world
 * become one small file.
 */
export type PosterVariant = 'wide' | 'phone';
export const PHONE_MAX_VW = 600;
export const PHONE_BOX = [600, 480] as const;
/** Phone pictures are drawn at 2x, at most this many pixels a side. */
export const PHONE_MAX_PX = 1600;

/** Longest side of a picture in pixels (memory on phones; the picture is temporary). */
export const POSTER_MAX_PX = 3072;

/** Pixel size of a picture of `crop` at `zoom` for a device pixel ratio of `density`. */
export function posterPixels(
  crop: Crop,
  zoom: number,
  density: number,
  maxPx = POSTER_MAX_PX,
): [number, number] {
  const k = 2 ** zoom;
  const d = Math.min(density, maxPx / (Math.max(crop.w, crop.h) * k));
  return [Math.max(1, Math.round(crop.w * k * d)), Math.max(1, Math.round(crop.h * k * d))];
}

export type PosterPaint =
  | { kind: 'default' }
  | { kind: 'islam'; muslim: readonly string[] }
  | { kind: 'country'; ruling: readonly string[] };

type Geometry =
  | { type: 'Polygon'; coordinates: number[][][] }
  | { type: 'MultiPolygon'; coordinates: number[][][][] }
  | { type: 'LineString'; coordinates: number[][] }
  | { type: 'MultiLineString'; coordinates: number[][][] };
/** Any GeoJSON container of the shapes above (FeatureCollection, Feature, GeometryCollection). */
export type GeoShapes =
  | Geometry
  | { type: 'GeometryCollection'; geometries: Geometry[] }
  | { type: 'Feature'; geometry: Geometry | null }
  | { type: 'FeatureCollection'; features: { geometry: Geometry | null }[] };
type GeoFeatureCollection = GeoShapes;

/** MapLibre's ['interpolate', ['linear'], ['zoom'], z0, a, z1, b]. */
const interp = (z: number, z0: number, a: number, z1: number, b: number) =>
  z <= z0 ? a : z >= z1 ? b : a + ((b - a) * (z - z0)) / (z1 - z0);

/** Polities drawn at `year`: one record per polity (its largest snapshot), largest first. */
export function shownAt(features: readonly PolityFeature[], year: number): PolityProps[] {
  const best = new Map<string, PolityProps>();
  for (const f of features) {
    const p = f.properties;
    if (p.s <= year && year <= p.e && (best.get(p.p)?.a ?? -1) < p.a) best.set(p.p, p);
  }
  return [...best.values()].sort((a, b) => b.a - a.a);
}

function ringPath(ring: readonly number[][], digits: number): string {
  let d = '';
  let px = NaN;
  let py = NaN;
  for (const [lon, lat] of ring) {
    const x = Number(mercX(lon!).toFixed(digits));
    const y = Number(mercY(lat!).toFixed(digits));
    if (x === px && y === py) continue;
    d += `${d ? 'L' : 'M'}${x} ${y}`;
    px = x;
    py = y;
  }
  return d;
}

function geometryPath(g: Geometry, digits: number, close: boolean): string {
  const z = close ? 'Z' : '';
  switch (g.type) {
    case 'Polygon':
      return g.coordinates.map((r) => ringPath(r, digits) + z).join('');
    case 'MultiPolygon':
      return g.coordinates.flatMap((p) => p.map((r) => ringPath(r, digits) + z)).join('');
    case 'LineString':
      return ringPath(g.coordinates, digits);
    case 'MultiLineString':
      return g.coordinates.map((r) => ringPath(r, digits)).join('');
  }
}

function collectionPath(g: GeoShapes, digits: number, close: boolean): string {
  switch (g.type) {
    case 'FeatureCollection':
      return g.features
        .map((f) => (f.geometry ? geometryPath(f.geometry, digits, close) : ''))
        .join('');
    case 'Feature':
      return g.geometry ? geometryPath(g.geometry, digits, close) : '';
    case 'GeometryCollection':
      return g.geometries.map((x) => geometryPath(x, digits, close)).join('');
    default:
      return geometryPath(g, digits, close);
  }
}

const r3 = (n: number) => Number(n.toFixed(4));

/**
 * The picture as an SVG document (viewBox = the whole Mercator world). Draw order and style
 * follow the live map: ocean, graticule, land, polity fills, low-certainty hatching, borders
 * by certainty (solid / dashed / dotted), rivers and the modern border (country view),
 * coasts, capitals.
 */
export function posterSvg({
  features,
  year,
  meta,
  land,
  zoom,
  paint,
  rivers = null,
  border = null,
  crop = { x: 0, y: 0, w: WORLD, h: WORLD },
}: {
  features: readonly PolityFeature[];
  year: number | null;
  meta: MapMeta;
  land: GeoFeatureCollection;
  zoom: number;
  paint: PosterPaint;
  rivers?: GeoFeatureCollection | null;
  border?: GeoFeatureCollection | null;
  crop?: Crop;
}): string {
  const k = 2 ** zoom;
  const px = (n: number) => r3(n / k); // CSS px at `zoom` → world units
  // Enough precision for a tenth of a pixel at this zoom.
  const digits = Math.max(1, Math.min(4, Math.ceil(Math.log10(k * 10))));
  const parts: string[] = [];
  parts.push(`<rect width="${WORLD}" height="${WORLD}" fill="${colors.ocean}"/>`);

  // Graticule: every 15°, parchment at 7%.
  let grat = '';
  for (let lon = -180; lon <= 180; lon += 15)
    grat += `M${r3(mercX(lon))} ${r3(mercY(85))}V${r3(mercY(-85))}`;
  for (let lat = -75; lat <= 75; lat += 15) grat += `M0 ${r3(mercY(lat))}H${WORLD}`;
  parts.push(
    `<path d="${grat}" fill="none" stroke="${colors.parchment}" stroke-opacity="0.07" stroke-width="${px(0.6)}"/>`,
  );

  const landPath = collectionPath(land, digits, true);
  parts.push(`<path d="${landPath}" fill="${colors.land}"/>`);

  const shown =
    year === null ? [] : features.filter((f) => f.properties.s <= year && year <= f.properties.e);
  const colorOf = (p: string) => {
    const t = meta.polities[p]?.[2];
    return (t && colors[t as keyof typeof colors]) || colors.bronze;
  };
  const muslim = new Set(paint.kind === 'islam' ? paint.muslim : []);
  const ruling = paint.kind === 'country' ? paint.ruling : [];
  const fillOf = (p: string): [string, number] => {
    if (paint.kind === 'country')
      return p === ruling[0]
        ? [colors.gold, 0.8]
        : ruling.includes(p)
          ? [colors.gold, 0.5]
          : [colorOf(p), 0.3];
    if (paint.kind === 'islam')
      return muslim.has(p) ? [colors.islamicGreen, 0.7] : [colorOf(p), 0.28];
    return [colorOf(p), 0.7];
  };
  const lineOf = (p: string): [string, number] =>
    paint.kind === 'islam'
      ? muslim.has(p)
        ? [colors.gold, 0.95]
        : [colors.parchment, 0.24]
      : [colors.parchment, 0.6];

  const paths = shown.map((f) => ({
    p: f.properties.p,
    c: f.properties.c,
    d: geometryPath(f.geometry, digits, true),
  }));

  // Fills.
  for (const s of paths) {
    const [fill, op] = fillOf(s.p);
    parts.push(`<path d="${s.d}" fill="${fill}" fill-opacity="${op}"/>`);
  }
  // Hatching on low-certainty polities (8 px tiles, a parchment diagonal at 55%, layer 50%).
  const low = paths.filter((s) => s.c === 0);
  if (low.length) {
    const t = px(8);
    parts.push(
      `<defs><pattern id="h" patternUnits="userSpaceOnUse" width="${t}" height="${t}"><path d="M0 ${t}L${t} 0M${-t / 8} ${t / 8}L${t / 8} ${-t / 8}M${(t * 7) / 8} ${(t * 9) / 8}L${(t * 9) / 8} ${(t * 7) / 8}" stroke="${colors.parchment}" stroke-opacity="0.55" stroke-width="${px(1)}"/></pattern></defs>`,
    );
    for (const s of low) parts.push(`<path d="${s.d}" fill="url(#h)" fill-opacity="0.5"/>`);
  }
  // Borders: high solid, medium dashed [4, 3] × width, low dotted [0.2, 2.4] × width, round.
  const width = interp(zoom, 1, 0.6, 6, 1.6);
  const wide = interp(zoom, 1, 0.9, 6, 2.4);
  for (const c of [2, 1, 0] as const) {
    const w = c === 0 ? wide : width;
    const dash =
      c === 1 ? `${px(4 * w)} ${px(3 * w)}` : c === 0 ? `${px(0.2 * w)} ${px(2.4 * w)}` : '';
    for (const s of paths.filter((x) => x.c === c)) {
      const [stroke, op] = lineOf(s.p);
      parts.push(
        `<path d="${s.d}" fill="none" stroke="${stroke}" stroke-opacity="${op}" stroke-width="${px(w)}" stroke-linejoin="round"${c === 0 ? ' stroke-linecap="round"' : ''}${dash ? ` stroke-dasharray="${dash}"` : ''}/>`,
      );
    }
  }
  if (rivers)
    parts.push(
      `<path d="${collectionPath(rivers, digits, false)}" fill="none" stroke="#6f9cc4" stroke-opacity="0.75" stroke-width="${px(interp(zoom, 2, 0.6, 6, 1.6))}" stroke-linejoin="round" stroke-linecap="round"/>`,
    );
  // Coasts: gold at 45%, 0.8 px.
  parts.push(
    `<path d="${landPath}" fill="none" stroke="${colors.gold}" stroke-opacity="0.45" stroke-width="${px(0.8)}"/>`,
  );
  if (border)
    parts.push(
      `<path d="${collectionPath(border, digits, true)}" fill="none" stroke="${colors.parchment}" stroke-opacity="0.9" stroke-width="${px(1.2)}" stroke-dasharray="${px(3 * 1.2)} ${px(2 * 1.2)}"/>`,
    );
  // Capitals of the polities shown (the controller's rule: one dot per distinct place).
  if (year !== null) {
    const r = interp(zoom, 1, 2.5, 6, 5);
    const dots: CapitalTuple[] = [];
    for (const p of shownAt(shown, year)) {
      const m = meta.polities[p.p];
      if (!m) continue;
      for (const c of capitalsAt(m, year))
        if (!dots.some((d) => Math.abs(d[2] - c[2]) < 0.1 && Math.abs(d[3] - c[3]) < 0.1))
          dots.push(c);
    }
    for (const c of dots)
      parts.push(
        `<circle cx="${r3(mercX(c[2]))}" cy="${r3(mercY(c[3]))}" r="${px(r)}" fill="${colors.goldBright}" stroke="${colors.obsidian}" stroke-width="${px(1.2)}"/>`,
      );
  }
  const c = crop;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${r3(c.x)} ${r3(c.y)} ${r3(c.w)} ${r3(c.h)}" width="${r3(c.w)}" height="${r3(c.h)}" shape-rendering="geometricPrecision">${parts.join('')}</svg>`;
}
