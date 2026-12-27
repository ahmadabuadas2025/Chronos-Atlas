/**
 * Small SVG maps for the Open Graph images (pure, tested): Natural Earth land in an
 * equirectangular projection, optionally a country's modern border and points (capitals).
 */
type Ring = number[][];
type Geometry =
  { type: 'Polygon'; coordinates: Ring[] } | { type: 'MultiPolygon'; coordinates: Ring[][] };

export interface Frame {
  /** [west, south, east, north] in degrees. */
  bbox: [number, number, number, number];
  width: number;
  height: number;
}

/** The bbox grown to the frame's aspect ratio (and by `pad`), clamped to the world. */
export function fitFrame(
  bbox: [number, number, number, number],
  width: number,
  height: number,
  pad = 0.35,
): Frame {
  let [w, s, e, n] = bbox;
  const dx = (e - w) * pad;
  const dy = (n - s) * pad;
  w -= dx;
  e += dx;
  s -= dy;
  n += dy;
  const aspect = width / height;
  const cx = (w + e) / 2;
  const cy = (s + n) / 2;
  let lonSpan = e - w;
  let latSpan = n - s;
  if (lonSpan / latSpan > aspect) latSpan = lonSpan / aspect;
  else lonSpan = latSpan * aspect;
  lonSpan = Math.min(lonSpan, 360);
  latSpan = Math.min(latSpan, 170);
  return {
    bbox: [cx - lonSpan / 2, cy - latSpan / 2, cx + lonSpan / 2, cy + latSpan / 2],
    width,
    height,
  };
}

export function project(f: Frame, lon: number, lat: number): [number, number] {
  const [w, s, e, n] = f.bbox;
  return [((lon - w) / (e - w)) * f.width, ((n - lat) / (n - s)) * f.height];
}

function ringPath(f: Frame, ring: Ring): string {
  let d = '';
  let last = '';
  for (const [i, [lon, lat]] of ring.entries()) {
    const [x, y] = project(f, lon!, lat!);
    const p = `${x.toFixed(1)} ${y.toFixed(1)}`;
    if (p === last) continue;
    d += (i === 0 ? 'M' : 'L') + p;
    last = p;
  }
  return d + 'Z';
}

export function geometryPath(f: Frame, g: Geometry): string {
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  return polys.map((rings) => rings.map((r) => ringPath(f, r)).join('')).join('');
}

const esc = (s: string) => s.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`);

export function mapSvg({
  frame,
  land,
  outline,
  points = [],
  colors,
}: {
  frame: Frame;
  land: Geometry[];
  outline?: Geometry[];
  points?: { lon: number; lat: number; r: number; strong?: boolean }[];
  colors: {
    ocean: string;
    land: string;
    coast: string;
    outline: string;
    point: string;
    ring: string;
  };
}): string {
  const { width: W, height: H } = frame;
  const landPath = land.map((g) => geometryPath(frame, g)).join('');
  const outlinePath = outline?.map((g) => geometryPath(frame, g)).join('') ?? '';
  const grat: string[] = [];
  for (let lon = -180; lon <= 180; lon += 30) {
    const [x] = project(frame, lon, 0);
    if (x >= 0 && x <= W) grat.push(`M${x.toFixed(1)} 0V${H}`);
  }
  for (let lat = -60; lat <= 80; lat += 20) {
    const [, y] = project(frame, 0, lat);
    if (y >= 0 && y <= H) grat.push(`M0 ${y.toFixed(1)}H${W}`);
  }
  const dots = points
    .map(({ lon, lat, r, strong }) => {
      const [x, y] = project(frame, lon, lat);
      if (x < -r || y < -r || x > W + r || y > H + r) return '';
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${strong ? colors.point : 'none'}" stroke="${strong ? colors.ring : colors.point}" stroke-width="${strong ? 2 : 1.5}"/>`;
    })
    .join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
    `<rect width="${W}" height="${H}" fill="${colors.ocean}"/>` +
    `<path d="${grat.join('')}" stroke="${esc(colors.coast)}" stroke-opacity="0.18" stroke-width="1" fill="none"/>` +
    `<path d="${landPath}" fill="${colors.land}" stroke="${colors.coast}" stroke-opacity="0.55" stroke-width="1"/>` +
    (outlinePath
      ? `<path d="${outlinePath}" fill="none" stroke="${colors.outline}" stroke-width="2.5" stroke-dasharray="7 5"/>`
      : '') +
    dots +
    `</svg>`
  );
}
