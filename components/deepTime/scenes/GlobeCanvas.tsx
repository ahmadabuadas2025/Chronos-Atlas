'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Line,
  LineDashedMaterial,
  LinearFilter,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
  TextureLoader,
  Vector3,
} from 'three';
import { colors } from '@/lib/design/tokens';
import { FrameGovernor } from '@/lib/motion/adaptive';
import { WORLD_CAMERA } from '@/lib/map/poster';
import { mercY, type LonLat } from '@/lib/deepTime/paleo';

export const PALEO_BASE = '/data/paleo';

export interface GlobeMarker {
  id: string;
  label: string;
  at: LonLat;
  kind: 'site' | 'impact';
  /** Impact: when it was reached (performance.now()), for the flash. */
  since?: number;
}
export interface GlobeRoute {
  id: string;
  from: LonLat;
  to: LonLat;
}

export interface GlobeCanvasProps {
  stage: string;
  /** Snapshot files (Ma) around the time and the blend between them; null = no continents. */
  snapshot: { dir: string; older: number; younger: number; mix: number } | null;
  /** Sea level (m) when the shelves are drawn from today's sea floor (last 430,000 years). */
  seaLevel: number | null;
  oxygen: number;
  snow: number;
  dim: number;
  /** 0 = globe, 1 = flat in the map's projection at the map's world view. */
  flat: number;
  markers: GlobeMarker[];
  routes: GlobeRoute[];
  motion: boolean;
  /** CSS px at the bottom covered by the caption bar: the globe is fitted above it. */
  inset?: number;
  onLevel?: (level: number) => void;
}

const R = 1.55;
const D = 5.2;
const FOV = 40;
const IDLE_MS = 8000;
const ACTIVE_MS = 400;
const DEG = Math.PI / 180;

/** Where each stage turns the globe (lon, lat in degrees). */
const FOCUS: Record<string, [number, number]> = {
  'k-pg': [-70, 18],
  dinosaurs: [-30, -10],
  pangea: [0, 0],
  'ice-ages': [35, 15],
  'glacial-maximum': [WORLD_CAMERA.lon, WORLD_CAMERA.lat],
  deglaciation: [WORLD_CAMERA.lon, WORLD_CAMERA.lat],
};
const DEFAULT_FOCUS: [number, number] = [20, 12];

const hex = (h: string) => new Color(h);

const VERT = /* glsl */ `
uniform float uFlat, uLon0, uLat0, uScale, uR;
varying vec2 vUv;
varying vec3 vN;
float merc(float lat) { float c = clamp(lat, -1.4844, 1.4844); return log(tan(0.78539816 + c * 0.5)); }
void main() {
  vUv = uv;
  float lon = (uv.x * 2.0 - 1.0) * 3.14159265;
  float lat = (uv.y - 0.5) * 3.14159265;
  float dl = lon - uLon0;
  vec3 s = vec3(cos(lat) * sin(dl), sin(lat), cos(lat) * cos(dl));
  float c = cos(uLat0), sn = sin(uLat0);
  s = vec3(s.x, s.y * c - s.z * sn, s.y * sn + s.z * c);
  vec3 pl = vec3(dl * uScale, (merc(lat) - merc(uLat0)) * uScale, 0.0);
  vec3 p = mix(s * uR, pl, uFlat);
  vN = normalize(mix(s, vec3(0.0, 0.0, 1.0), uFlat));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const FRAG = /* glsl */ `
uniform sampler2D uA, uB, uShelf;
uniform float uMix, uHasLand, uUseShelf, uSea, uOxygen, uSnow, uDim, uFlat, uRim;
uniform vec3 uOceanOld, uOceanNew, uOceanMap, uLand, uLandMap, uGold, uHazeOld, uHazeNew, uIce;
varying vec2 vUv;
varying vec3 vN;
void main() {
  float land = 0.0;
  if (uHasLand > 0.5) land = mix(texture2D(uA, vUv).r, texture2D(uB, vUv).r, uMix);
  if (uUseShelf > 0.5) {
    float sh = texture2D(uShelf, vUv).r;
    land = smoothstep(uSea - 0.006, uSea + 0.006, sh);
  }
  float l = smoothstep(0.42, 0.58, land);
  float edge = smoothstep(0.25, 0.5, land) - smoothstep(0.5, 0.75, land);
  vec3 ocean = mix(mix(uOceanOld, uOceanNew, uOxygen), uOceanMap, uFlat);
  vec3 ground = mix(uLand, uLandMap, uFlat);
  vec3 col = mix(ocean, ground, l) + uGold * edge * 0.55;
  col = mix(col, uIce, uSnow * 0.88);
  vec3 L = normalize(vec3(-0.45, 0.55, 0.7));
  float lam = 0.38 + 0.62 * max(dot(vN, L), 0.0);
  col *= mix(lam, 1.0, uFlat);
  col *= 1.0 - 0.6 * uDim;
  float rim = pow(1.0 - max(vN.z, 0.0), 3.0) * (1.0 - uFlat) * uRim;
  col += mix(uHazeOld, uHazeNew, uOxygen) * rim * 0.7;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

/** The same mapping as the vertex shader, for markers and route lines. */
function toScene(p: LonLat, lon0: number, lat0: number, flat: number, scale: number, lift = 1) {
  const lon = p.lon * DEG;
  const lat = p.lat * DEG;
  const dl = lon - lon0;
  const x = Math.cos(lat) * Math.sin(dl);
  let y = Math.sin(lat);
  let z = Math.cos(lat) * Math.cos(dl);
  const c = Math.cos(lat0);
  const s = Math.sin(lat0);
  [y, z] = [y * c - z * s, y * s + z * c];
  const front = z;
  const px = dl * scale;
  const py = (mercY(lat) - mercY(lat0)) * scale;
  return {
    v: new Vector3(
      x * R * lift * (1 - flat) + px * flat,
      y * R * lift * (1 - flat) + py * flat,
      z * R * lift * (1 - flat) + 0.002 * flat,
    ),
    front: flat > 0.5 || front > 0.05,
  };
}

function slerp(a: LonLat, b: LonLat, n: number): LonLat[] {
  const v = (p: LonLat) => {
    const la = p.lat * DEG;
    const lo = p.lon * DEG;
    return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)] as const;
  };
  const A = v(a);
  const B = v(b);
  const w = Math.acos(Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2]));
  const out: LonLat[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const k1 = w ? Math.sin((1 - t) * w) / Math.sin(w) : 1 - t;
    const k2 = w ? Math.sin(t * w) / Math.sin(w) : t;
    const x = k1 * A[0] + k2 * B[0];
    const y = k1 * A[1] + k2 * B[1];
    const z = k1 * A[2] + k2 * B[2];
    out.push({ lon: Math.atan2(y, x) / DEG, lat: Math.atan2(z, Math.hypot(x, y)) / DEG });
  }
  return out;
}

const textures = new Map<string, Promise<Texture>>();
function loadTexture(url: string): Promise<Texture> {
  let p = textures.get(url);
  if (!p) {
    p = new TextureLoader().loadAsync(url).then((t) => {
      t.minFilter = LinearFilter;
      t.generateMipmaps = false;
      return t;
    });
    textures.set(url, p);
  }
  return p;
}

function Globe(props: GlobeCanvasProps & { overlay: React.RefObject<HTMLDivElement | null> }) {
  const { stage, snapshot, seaLevel, oxygen, snow, dim, flat, markers, routes, motion, onLevel } =
    props;
  const { camera, size, invalidate } = useThree();
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          uA: { value: null },
          uB: { value: null },
          uShelf: { value: null },
          uMix: { value: 0 },
          uHasLand: { value: 0 },
          uUseShelf: { value: 0 },
          uSea: { value: 200 / 255 },
          uOxygen: { value: 1 },
          uSnow: { value: 0 },
          uDim: { value: 0 },
          uFlat: { value: 0 },
          uRim: { value: 1 },
          uLon0: { value: 0 },
          uLat0: { value: 0 },
          uScale: { value: 1 },
          uR: { value: R },
          uOceanOld: { value: hex('#2a4636') },
          uOceanNew: { value: hex('#1f3a4f') },
          uOceanMap: { value: hex('#18232a') },
          uLand: { value: hex('#6b5638') },
          uLandMap: { value: hex('#3a3125') },
          uGold: { value: hex(colors.gold) },
          uHazeOld: { value: hex('#9c6a3a') },
          uHazeNew: { value: hex('#5f8fbf') },
          uIce: { value: hex('#e8eef2') },
        },
      }),
    [],
  );
  const geometry = useMemo(() => new SphereGeometry(1, 128, 64), []);
  const lineMat = useMemo(
    () => new LineDashedMaterial({ color: colors.goldBright, dashSize: 0.05, gapSize: 0.035 }),
    [],
  );
  const routeKey = routes.map((r) => r.id).join('|');
  const lines = useMemo(() => {
    const m = new Map<string, Line>();
    for (const id of routeKey ? routeKey.split('|') : [])
      m.set(id, new Line(new BufferGeometry(), lineMat));
    return m;
  }, [routeKey, lineMat]);
  const st = useRef({
    lon0: DEFAULT_FOCUS[0] * DEG,
    lat0: DEFAULT_FOCUS[1] * DEG,
    spin: 0,
    snow,
    oxygen,
    dim,
    flat,
    lastChange: performance.now(),
    level: 0,
    routeStart: new Map<string, number>(),
    labelWidth: new Map<string, number>(),
  });
  const governor = useMemo(() => new FrameGovernor(22, 2000), []);

  // Textures: the two snapshots around the time, or the sea floor for the ice ages.
  const useShelf = seaLevel !== null;
  const dir = snapshot?.dir ?? null;
  const older = snapshot?.older ?? null;
  const younger = snapshot?.younger ?? null;
  useEffect(() => {
    let alive = true;
    const u = material.uniforms;
    if (useShelf) {
      void loadTexture(`${PALEO_BASE}/shelf.png`).then((t) => {
        if (!alive) return;
        u.uShelf!.value = t;
        u.uUseShelf!.value = 1;
        invalidate();
      });
    } else u.uUseShelf!.value = 0;
    if (dir === null) {
      u.uHasLand!.value = 0;
    } else {
      const a = `${PALEO_BASE}/${dir}/${older}.png`;
      const b = `${PALEO_BASE}/${dir}/${younger}.png`;
      void Promise.all([loadTexture(a), loadTexture(b)]).then(([ta, tb]) => {
        if (!alive) return;
        u.uA!.value = ta;
        u.uB!.value = tb;
        u.uHasLand!.value = 1;
        invalidate();
      });
    }
    return () => {
      alive = false;
    };
  }, [dir, older, younger, useShelf, material, invalidate]);

  useEffect(() => {
    if (seaLevel !== null) material.uniforms.uSea!.value = (200 + seaLevel) / 255;
    st.current.lastChange = performance.now();
    invalidate();
  }, [seaLevel, stage, oxygen, snow, dim, flat, markers, routes, material, invalidate]);

  useFrame((_, dt) => {
    const s = st.current;
    const now = performance.now();
    if (motion && now - s.lastChange < ACTIVE_MS) {
      const stepped = governor.frame(now, dt * 1000);
      if (stepped !== null) {
        s.level = stepped;
        onLevel?.(stepped);
      }
    } else governor.pause();
    const k = motion ? Math.min(1, dt * 3) : 1;
    // Turn towards the stage's focus (or the map's view while flattening); a slow sway.
    if (motion) s.spin += Math.min(dt, 0.05);
    const [flon, flat0] = FOCUS[stage] ?? DEFAULT_FOCUS;
    const sway = motion ? Math.sin(s.spin * 0.12) * 18 * (1 - flat) : 0;
    const tLon = (flon + sway) * (1 - flat) * DEG + WORLD_CAMERA.lon * DEG * flat;
    const tLat = (flat0 * (1 - flat) + WORLD_CAMERA.lat * flat) * DEG;
    s.lon0 += (tLon - s.lon0) * k;
    s.lat0 += (tLat - s.lat0) * k;
    s.snow += (snow - s.snow) * k;
    s.oxygen += (oxygen - s.oxygen) * k;
    s.dim += (dim - s.dim) * k;
    s.flat += (flat - s.flat) * k;

    // As a globe: fitted into the space above the caption bar (90% of its height). Flat: the
    // camera of the map's world view (512 * 2^zoom CSS px per 360 degrees), so the swap to
    // MapLibre at 10,000 BCE has no jump.
    const tan = Math.tan((FOV / 2) * DEG);
    const inset = Math.min(props.inset ?? 0, size.height * 0.6);
    const free = Math.max(1, size.height - inset);
    const aspect = size.width / Math.max(1, size.height);
    const fit = Math.max(
      (2 * R * size.height) / (0.9 * free * 2 * tan),
      (2 * R) / (0.9 * 2 * tan * aspect),
    );
    const dist = fit + (D - fit) * s.flat;
    const unitsPerPx = (2 * dist * tan) / size.height;
    const scale = ((512 * 2 ** WORLD_CAMERA.zoom) / (2 * Math.PI)) * unitsPerPx;
    const u = material.uniforms;
    u.uLon0!.value = s.lon0;
    u.uLat0!.value = s.lat0;
    u.uFlat!.value = s.flat;
    u.uScale!.value = scale;
    u.uSnow!.value = s.snow;
    u.uOxygen!.value = s.oxygen;
    u.uDim!.value = s.dim;
    u.uRim!.value = s.level >= 2 ? 0 : 1;
    if (snapshot) u.uMix!.value = snapshot.mix;

    // Centred in the space above the caption bar while a globe; like the map once flat.
    const off = -(inset / 2) * unitsPerPx * (1 - s.flat);
    camera.position.set(0, off, dist);
    camera.lookAt(0, off, 0);

    // Markers (DOM) and route lines.
    const el = props.overlay.current;
    if (el) {
      // Labels never overlap: the newest site keeps its label, an older one that would collide
      // keeps only its dot (every name is in the screen-reader list and the dot's title).
      const placed: [number, number, number, number][] = [];
      for (let i = markers.length - 1; i >= 0; i--) {
        const m = markers[i]!;
        const node = el.querySelector<HTMLElement>(`[data-marker="${m.id}"]`);
        if (!node) continue;
        const { v, front } = toScene(m.at, s.lon0, s.lat0, s.flat, scale, 1.01);
        v.project(camera);
        const x = (v.x * 0.5 + 0.5) * size.width;
        const y = (-v.y * 0.5 + 0.5) * size.height;
        node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        node.style.opacity = front ? '1' : '0';
        let w = s.labelWidth.get(m.id);
        if (w === undefined) {
          w = (node.lastElementChild as HTMLElement | null)?.offsetWidth ?? 0;
          s.labelWidth.set(m.id, w);
        }
        const box: [number, number, number, number] = [x - 6, y - 12, x + 14 + w, y + 12];
        const free =
          front &&
          box[2] <= size.width &&
          !placed.some((b) => b[0] < box[2] && box[0] < b[2] && b[1] < box[3] && box[1] < b[3]);
        if (free) placed.push(box);
        else if (front) placed.push([x - 6, y - 6, x + 6, y + 6]);
        node.dataset.label = free ? 'on' : 'off';
        if (m.kind === 'impact' && m.since !== undefined) {
          const t = (now - m.since) / 1000;
          const flash = motion && s.level < 3 ? Math.max(0, 1 - t / 1.6) : 0;
          node.style.setProperty('--flash', flash.toFixed(3));
        }
      }
    }
    for (const r of routes) {
      const line = lines.get(r.id);
      if (!line) continue;
      if (!s.routeStart.has(r.id)) s.routeStart.set(r.id, now);
      const pts = slerp(r.from, r.to, 64);
      const pos: number[] = [];
      for (const p of pts) {
        const { v } = toScene(p, s.lon0, s.lat0, s.flat, scale, 1.012);
        pos.push(v.x, v.y, v.z);
      }
      line.geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
      line.computeLineDistances();
      const grow = motion ? Math.min(1, (now - s.routeStart.get(r.id)!) / 1500) : 1;
      line.geometry.setDrawRange(0, Math.max(2, Math.round(grow * pts.length)));
      line.visible = s.level < 2;
    }

    const busy =
      Math.abs(s.flat - flat) > 1e-3 ||
      Math.abs(s.snow - snow) > 1e-3 ||
      Math.abs(s.oxygen - oxygen) > 1e-3 ||
      Math.abs(s.dim - dim) > 1e-3 ||
      Math.abs(s.lon0 - tLon) > 1e-4 ||
      Math.abs(s.lat0 - tLat) > 1e-4 ||
      (motion && now - s.lastChange < IDLE_MS) ||
      markers.some((m) => m.since !== undefined && now - m.since < 1700);
    if (busy) invalidate();
  });

  return (
    <group>
      <mesh geometry={geometry} material={material} />
      {[...lines].map(([id, line]) => (
        <primitive key={id} object={line} />
      ))}
    </group>
  );
}

/** Scene C (the changing Earth): a globe of reconstructed continents, flattening into the map. */
export default function GlobeCanvas(props: GlobeCanvasProps) {
  const overlay = useRef<HTMLDivElement>(null);
  return (
    <>
      <Canvas
        aria-hidden="true"
        camera={{ position: [0, -0.5, D], fov: FOV }}
        dpr={[1, 1.5]}
        frameloop="demand"
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        style={{ position: 'absolute', inset: 0 }}
        data-testid="globe-canvas"
      >
        <color attach="background" args={[colors.obsidian]} />
        <Globe {...props} overlay={overlay} />
      </Canvas>
      {/* Positions come from the canvas (physical pixels), so the layer is laid out left to right. */}
      <div
        ref={overlay}
        aria-hidden="true"
        dir="ltr"
        className="pointer-events-none absolute inset-0"
      >
        {props.markers.map((m) => (
          <div
            key={m.id}
            data-marker={m.id}
            className={`globe-marker absolute start-0 top-0 ${m.kind === 'impact' ? 'globe-impact' : ''}`}
          >
            <span className="globe-marker-dot" />
            <span className="globe-marker-label t-caption" dir="auto">
              {m.label}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}
