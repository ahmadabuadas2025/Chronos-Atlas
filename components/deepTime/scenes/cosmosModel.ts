/**
 * Scene A, the cosmos: particle layouts and how each stage places and colours them (pure).
 * The pictures are illustrations of what each sourced caption says (expansion, a glowing
 * field, darkness and clumping, first stars, small galaxies, a spiral galaxy, a disk around a
 * young star); no shape here is a measurement.
 */
import { colors } from '@/lib/design/tokens';

export const MAX_PARTICLES = 6000;
/** Particles drawn per quality level (adaptive quality drops these first). */
export const PARTICLES_BY_LEVEL = [6000, 3000, 1500, 1500] as const;
/** Bright points drawn larger (stars, the young Sun); off at the lowest level. */
export const MAX_GLOW = 600;

export type CosmosStage =
  | 'cosmos-big-bang'
  | 'cosmos-first-light'
  | 'cosmos-dark-ages'
  | 'cosmos-first-stars'
  | 'cosmos-first-galaxies'
  | 'cosmos-milky-way'
  | 'cosmos-sun';

/** Camera distance and tilt per stage (radians around x). */
export const CAMERA: Record<CosmosStage, { z: number; tilt: number }> = {
  'cosmos-big-bang': { z: 14, tilt: 0 },
  'cosmos-first-light': { z: 11, tilt: 0 },
  'cosmos-dark-ages': { z: 11, tilt: 0 },
  'cosmos-first-stars': { z: 11.5, tilt: 0.1 },
  'cosmos-first-galaxies': { z: 12.5, tilt: 0.15 },
  'cosmos-milky-way': { z: 12, tilt: 1.0 },
  'cosmos-sun': { z: 10, tilt: 0.55 },
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const hex = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const C = {
  parchment: hex(colors.parchment),
  goldBright: hex(colors.goldBright),
  gold: hex(colors.gold),
  terracotta: hex(colors.terracotta),
  lapis: hex(colors.lapis),
  porphyry: hex(colors.porphyry),
};

/** Per-particle seeds and the layouts every stage draws from. */
export interface CosmosModel {
  n: number;
  dir: Float32Array; // unit direction
  speed: Float32Array; // 0.35 … 1
  field: Float32Array; // uniform in a ball (first light, dark ages)
  web: Float32Array; // on the cosmic web: nodes and filaments
  galaxy: Float32Array; // local disk coords in a small galaxy: [radius, angle, height]
  galaxyOf: Uint8Array; // which small galaxy
  galaxyCenters: Float32Array;
  galaxyAxes: Float32Array; // two unit vectors spanning each galaxy's plane
  spiral: Float32Array; // [radius, angle, height] in the Milky Way's plane
  disk: Float32Array; // [radius, angle, height] in the young Sun's disk
  tone: Float32Array; // 0 … 1, for colour variation
  rank: Float32Array; // 0 … 1, low = becomes a bright star first
}

const gauss = (r: () => number) => {
  const u = Math.max(1e-9, r());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
};

export function buildCosmos(n = MAX_PARTICLES, seed = 7): CosmosModel {
  const r = rng(seed);
  const dir = new Float32Array(n * 3);
  const speed = new Float32Array(n);
  const field = new Float32Array(n * 3);
  const web = new Float32Array(n * 3);
  const galaxy = new Float32Array(n * 3);
  const galaxyOf = new Uint8Array(n);
  const spiral = new Float32Array(n * 3);
  const disk = new Float32Array(n * 3);
  const tone = new Float32Array(n);
  const rank = new Float32Array(n);

  // The cosmic web: nodes in a flattened ball, each joined to its two nearest neighbours.
  const NODES = 28;
  const nodes: number[][] = [];
  for (let k = 0; k < NODES; k++) {
    const u = r() * 2 - 1;
    const a = r() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const rad = 6.2 * Math.cbrt(r());
    nodes.push([s * Math.cos(a) * rad, u * rad * 0.7, s * Math.sin(a) * rad]);
  }
  const d2 = (p: number[], q: number[]) =>
    (p[0]! - q[0]!) ** 2 + (p[1]! - q[1]!) ** 2 + (p[2]! - q[2]!) ** 2;
  const edges: [number, number][] = [];
  nodes.forEach((p, k) => {
    const near = nodes
      .map((q, j) => [j, d2(p, q)] as const)
      .filter(([j]) => j !== k)
      .sort((a, b) => a[1] - b[1])
      .slice(0, 2);
    for (const [j] of near) edges.push([k, j]);
  });
  // Small galaxies at the first 14 nodes, each in its own plane.
  const G = 14;
  const galaxyCenters = new Float32Array(G * 3);
  const galaxyAxes = new Float32Array(G * 6);
  for (let g = 0; g < G; g++) {
    galaxyCenters.set(nodes[g]!, g * 3);
    const a = [gauss(r), gauss(r), gauss(r)];
    const la = Math.hypot(a[0]!, a[1]!, a[2]!) || 1;
    const e1 = a.map((v) => v / la);
    // A second vector at right angles: cross with a fixed axis (or another if parallel).
    const ref = Math.abs(e1[1]!) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const e2 = [
      e1[1]! * ref[2]! - e1[2]! * ref[1]!,
      e1[2]! * ref[0]! - e1[0]! * ref[2]!,
      e1[0]! * ref[1]! - e1[1]! * ref[0]!,
    ];
    const l2 = Math.hypot(e2[0]!, e2[1]!, e2[2]!) || 1;
    galaxyAxes.set([...e1, ...e2.map((v) => v / l2)], g * 6);
  }

  for (let i = 0; i < n; i++) {
    const u = r() * 2 - 1;
    const a = r() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    dir.set([s * Math.cos(a), u, s * Math.sin(a)], i * 3);
    speed[i] = 0.35 + r() * 0.65;
    const rb = 7.5 * Math.cbrt(r());
    field.set([dir[i * 3]! * rb, dir[i * 3 + 1]! * rb, dir[i * 3 + 2]! * rb], i * 3);
    // On a node (35%) or along a filament.
    let p: number[];
    if (r() < 0.35) {
      const q = nodes[Math.floor(r() * NODES)]!;
      p = q.map((v) => v + gauss(r) * 0.38);
    } else {
      const [x, y] = edges[Math.floor(r() * edges.length)]!;
      const f = r();
      p = nodes[x]!.map((v, d) => v + (nodes[y]![d]! - v) * f + gauss(r) * 0.16);
    }
    web.set(p, i * 3);
    // The nearest small galaxy.
    let best = 0;
    let bd = Infinity;
    for (let g = 0; g < G; g++) {
      const dd = d2(p, nodes[g]!);
      if (dd < bd) {
        bd = dd;
        best = g;
      }
    }
    galaxyOf[i] = best;
    galaxy.set([0.08 + 0.85 * r() ** 0.8, r() * Math.PI * 2, gauss(r) * 0.04], i * 3);
    // The Milky Way: 18% bulge, the rest on two logarithmic arms.
    if (r() < 0.18) {
      spiral.set([Math.abs(gauss(r)) * 0.7, r() * Math.PI * 2, gauss(r) * 0.35], i * 3);
    } else {
      const rad = 0.5 + 5.4 * r() ** 0.85;
      const arm = r() < 0.5 ? 0 : Math.PI;
      spiral.set([rad, arm + Math.log(rad) * 2.3 + gauss(r) * 0.32, gauss(r) * 0.12], i * 3);
    }
    // The young Sun's disk: 8% in the centre, the rest a thin disk.
    if (r() < 0.08) disk.set([Math.abs(gauss(r)) * 0.22, r() * Math.PI * 2, gauss(r) * 0.2], i * 3);
    else disk.set([0.55 + 3.9 * r() ** 1.15, r() * Math.PI * 2, gauss(r) * 0.07], i * 3);
    tone[i] = r();
    rank[i] = r();
  }
  return {
    n,
    dir,
    speed,
    field,
    web,
    galaxy,
    galaxyOf,
    galaxyCenters,
    galaxyAxes,
    spiral,
    disk,
    tone,
    rank,
  };
}

export interface StageInput {
  /** 0 … 1 across the stage (the timeline's position). */
  progress: number;
  /** Seconds of slow motion (rotation); 0 when animations are off. */
  clock: number;
  /** Big Bang only: 0 = before it (a point), 1 = expanded. */
  bang: number;
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix3 = (
  out: Float32Array,
  o: number,
  a: readonly number[],
  b: readonly number[],
  t: number,
) => {
  out[o] = a[0]! + (b[0]! - a[0]!) * t;
  out[o + 1] = a[1]! + (b[1]! - a[1]!) * t;
  out[o + 2] = a[2]! + (b[2]! - a[2]!) * t;
};

const dim = (col: Float32Array, o: number, f: number) => {
  col[o]! *= f;
  col[o + 1]! *= f;
  col[o + 2]! *= f;
};

/**
 * Writes particle `i`'s position and colour for a stage; returns its glow (0 = none, else the
 * bright point's strength).
 */
export function place(
  m: CosmosModel,
  stage: CosmosStage,
  i: number,
  inp: StageInput,
  pos: Float32Array,
  col: Float32Array,
  o: number,
): number {
  const k = i * 3;
  const { progress: p, clock: t } = inp;
  const tone = m.tone[i]!;
  switch (stage) {
    case 'cosmos-big-bang': {
      const e = inp.bang;
      const rad = e > 0 ? (6.5 * e + 0.6 * p) * m.speed[i]! : 0.04 * m.speed[i]!;
      pos[o] = m.dir[k]! * rad;
      pos[o + 1] = m.dir[k + 1]! * rad;
      pos[o + 2] = m.dir[k + 2]! * rad;
      // White-hot, cooling to gold as it expands.
      mix3(col, o, C.parchment, C.goldBright, Math.min(1, e * 1.2));
      return e < 0.05 && m.rank[i]! < 0.1 ? 1 : 0;
    }
    case 'cosmos-first-light': {
      pos.set([m.field[k]!, m.field[k + 1]!, m.field[k + 2]!], o);
      // An almost even glow with faint mottling (the light still seen as the CMB).
      mix3(col, o, C.terracotta, C.gold, 0.3 + 0.5 * tone);
      return 0;
    }
    case 'cosmos-dark-ages': {
      const c = 0.2 + 0.55 * smooth(0, 1, p);
      for (let d = 0; d < 3; d++)
        pos[o + d] = m.field[k + d]! + (m.web[k + d]! - m.field[k + d]!) * c;
      // The glow fades early; then only dark gas.
      const fade = smooth(0, 0.3, p);
      const warm = [C.terracotta[0] * 0.9, C.terracotta[1] * 0.9, C.terracotta[2] * 0.9];
      const dark = [C.lapis[0] * 0.32, C.lapis[1] * 0.32, C.lapis[2] * 0.32];
      mix3(col, o, warm, dark, fade);
      return 0;
    }
    case 'cosmos-first-stars': {
      pos.set([m.web[k]!, m.web[k + 1]!, m.web[k + 2]!], o);
      const lit = m.rank[i]! < 0.015 + 0.06 * p;
      if (lit) mix3(col, o, C.parchment, C.lapis, 0.25 * tone);
      else
        mix3(
          col,
          o,
          [C.lapis[0] * 0.3, C.lapis[1] * 0.3, C.lapis[2] * 0.3],
          C.porphyry,
          0.2 * tone,
        );
      return lit ? 0.9 : 0;
    }
    case 'cosmos-first-galaxies': {
      const g = m.galaxyOf[i]!;
      const [rad, ang, h] = [
        m.galaxy[k]!,
        m.galaxy[k + 1]! + (t * 0.25) / (0.3 + m.galaxy[k]!),
        m.galaxy[k + 2]!,
      ];
      const scale = 0.35 + 0.45 * p;
      const a1 = Math.cos(ang) * rad * scale;
      const a2 = Math.sin(ang) * rad * scale;
      const ax = m.galaxyAxes;
      const g6 = g * 6;
      const c = smooth(0, 0.5, p) * 0.75 + 0.25;
      for (let d = 0; d < 3; d++) {
        const target = m.galaxyCenters[g * 3 + d]! + ax[g6 + d]! * a1 + ax[g6 + 3 + d]! * a2;
        // Height off the plane along the plane's normal is tiny; fold it into the spread.
        pos[o + d] = m.web[k + d]! + (target + h * 0.5 - m.web[k + d]!) * c;
      }
      const inner = rad < 0.3;
      mix3(col, o, inner ? C.goldBright : C.parchment, C.lapis, inner ? 0.1 : 0.45 * tone);
      // Thousands of points share a few small galaxies: dimmer each, or they burn out white.
      dim(col, o, 0.42);
      return m.rank[i]! < 0.015 ? 0.6 : 0;
    }
    case 'cosmos-milky-way': {
      const [r0, a0, h] = [m.spiral[k]!, m.spiral[k + 1]!, m.spiral[k + 2]!];
      const rad = r0 * (0.55 + 0.45 * smooth(0, 0.6, p));
      const ang = a0 - (t * 0.6) / (0.8 + r0);
      pos[o] = Math.cos(ang) * rad;
      pos[o + 1] = h;
      pos[o + 2] = Math.sin(ang) * rad;
      const bulge = r0 < 0.9;
      mix3(
        col,
        o,
        bulge ? C.goldBright : C.parchment,
        bulge ? C.gold : C.lapis,
        bulge ? 0.3 : 0.55 * tone,
      );
      return m.rank[i]! < 0.025 ? 0.6 : 0;
    }
    case 'cosmos-sun': {
      const [r0, a0, h] = [m.disk[k]!, m.disk[k + 1]!, m.disk[k + 2]!];
      // The cloud draws in to a disk as the stage goes on; inner parts turn faster.
      const rad = r0 * (1.35 - 0.35 * smooth(0, 0.5, p));
      const ang = a0 + (t * 1.2) / Math.pow(0.6 + r0, 1.5);
      pos[o] = Math.cos(ang) * rad;
      pos[o + 1] = h * (1.6 - 0.6 * smooth(0, 0.5, p));
      pos[o + 2] = Math.sin(ang) * rad;
      const centre = r0 < 0.5;
      if (centre) {
        mix3(col, o, C.parchment, C.goldBright, tone);
        dim(col, o, 0.5);
      } else mix3(col, o, C.terracotta, C.gold, 0.6 * tone);
      return centre && m.rank[i]! < 0.2 ? 0.45 : 0;
    }
  }
}
