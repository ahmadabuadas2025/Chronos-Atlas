// @ts-check
/**
 * Pure helpers for the route and city importers (tested in lib/map/overlays.test.ts).
 */

const A = 6378137;
const E = 0.0818191908426215; // WGS84 eccentricity

/** EPSG:3395 (World Mercator, ellipsoidal) metres → [lon, lat] degrees. */
export function fromWorldMercator(x, y) {
  const lon = (x / A) * (180 / Math.PI);
  const t = Math.exp(-y / A);
  let phi = Math.PI / 2 - 2 * Math.atan(t);
  for (let i = 0; i < 8; i++) {
    const es = E * Math.sin(phi);
    const next = Math.PI / 2 - 2 * Math.atan(t * ((1 - es) / (1 + es)) ** (E / 2));
    if (Math.abs(next - phi) < 1e-12) {
      phi = next;
      break;
    }
    phi = next;
  }
  return [lon, (phi * 180) / Math.PI];
}

/** Douglas–Peucker on [lon, lat] points; tolerance in degrees. Keeps both ends. */
export function simplify(points, tolerance) {
  if (points.length <= 2) return points.slice();
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  const t2 = tolerance * tolerance;
  while (stack.length) {
    const [a, b] = /** @type {[number, number]} */ (stack.pop());
    const [ax, ay] = points[a];
    const [bx, by] = points[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let max = -1;
    let idx = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = points[i];
      let d2;
      if (len2 === 0) d2 = (px - ax) ** 2 + (py - ay) ** 2;
      else {
        const u = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
        d2 = (px - ax - u * dx) ** 2 + (py - ay - u * dy) ** 2;
      }
      if (d2 > max) {
        max = d2;
        idx = i;
      }
    }
    if (max > t2) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

/** Round coordinates to `digits` decimals and drop consecutive duplicates. */
export function quantize(points, digits) {
  const f = 10 ** digits;
  /** @type {number[][]} */
  const out = [];
  for (const [x, y] of points) {
    const q = [Math.round(x * f) / f, Math.round(y * f) / f];
    const last = out.at(-1);
    if (!last || last[0] !== q[0] || last[1] !== q[1]) out.push(q);
  }
  return out;
}

/** Our calendar has no year 0: a source's 0 (astronomical) becomes 1 CE. */
export function noYearZero(y) {
  return y === 0 ? 1 : y;
}

/**
 * Join line segments that meet end to start and share the same properties key,
 * so the files carry fewer features. Segments are arrays of points.
 */
export function chain(segments, keyOf) {
  /** @type {Map<string, any[]>} */
  const groups = new Map();
  for (const s of segments) {
    const k = keyOf(s);
    const g = groups.get(k);
    if (g) g.push(s);
    else groups.set(k, [s]);
  }
  const out = [];
  const pk = (p) => `${p[0]},${p[1]}`;
  for (const [, group] of groups) {
    /** Endpoint → segment indices touching it (either end; segments may be reversed). */
    /** @type {Map<string, number[]>} */
    const at = new Map();
    const add = (k, i) => {
      const l = at.get(k);
      if (l) l.push(i);
      else at.set(k, [i]);
    };
    group.forEach((s, i) => {
      add(pk(s.points[0]), i);
      add(pk(s.points.at(-1)), i);
    });
    const used = new Uint8Array(group.length);
    /** Grow `pts` at its tail with unused segments that touch it. */
    const grow = (pts) => {
      for (;;) {
        const tail = pk(pts.at(-1));
        const j = (at.get(tail) ?? []).find((k) => !used[k]);
        if (j === undefined) return;
        used[j] = 1;
        const seg = group[j].points;
        pts.push(...(pk(seg[0]) === tail ? seg.slice(1) : seg.slice(0, -1).reverse()));
      }
    };
    // Start from line ends (degree 1) so chains are as long as possible, then the rest.
    const order = group
      .map((_, i) => i)
      .sort(
        (a, b) =>
          (at.get(pk(group[a].points[0]))?.length ?? 0) -
          (at.get(pk(group[b].points[0]))?.length ?? 0),
      );
    for (const i of order) {
      if (used[i]) continue;
      used[i] = 1;
      const pts = group[i].points.slice();
      grow(pts);
      pts.reverse();
      grow(pts);
      out.push({ ...group[i], points: pts });
    }
  }
  return out;
}

/**
 * Parse the Reba–Reitsma–Seto historical urban population CSV (SEDAC). Year columns are
 * detected from the header (e.g. "BC_3700", "AD_1000", "AD1000"); population cells may be
 * blank. Returns null if the expected columns are missing, so the importer can stop.
 */
export function parseUrbanCsv(text) {
  const rows = parseCsv(text);
  const head = rows[0]?.map((h) => h.trim()) ?? [];
  const col = (re) => head.findIndex((h) => re.test(h));
  const city = col(/^city$/i);
  const lat = col(/^lat(itude)?$/i);
  const lon = col(/^lon(gitude)?$/i);
  const cert = col(/^certainty$/i);
  const country = col(/^country$/i);
  const years = head
    .map((h, i) => {
      const m = /^(BC|AD)_?(\d+)$/i.exec(h);
      if (!m) return null;
      const y = Number(m[2]);
      return { i, year: m[1].toUpperCase() === 'BC' ? -y : noYearZero(y) };
    })
    .filter((x) => x !== null);
  if (city < 0 || lat < 0 || lon < 0 || years.length === 0) return null;
  return rows.slice(1).flatMap((r) => {
    const la = Number(r[lat]);
    const lo = Number(r[lon]);
    if (!r[city] || !Number.isFinite(la) || !Number.isFinite(lo)) return [];
    /** @type {[number, number][]} */
    const pop = [];
    for (const { i, year } of years) {
      const v = Number(String(r[i] ?? '').replace(/,/g, ''));
      if (String(r[i] ?? '').trim() !== '' && Number.isFinite(v) && v > 0) pop.push([year, v]);
    }
    return [
      {
        city: r[city].trim(),
        country: country >= 0 ? (r[country] ?? '').trim() : '',
        lat: la,
        lon: lo,
        certainty: cert >= 0 ? (r[cert] ?? '').trim() : '',
        pop,
      },
    ];
  });
}

/** Minimal RFC 4180 CSV parser (quoted fields, doubled quotes, CRLF). */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let q = false;
  const s = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else q = false;
      } else field += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}
