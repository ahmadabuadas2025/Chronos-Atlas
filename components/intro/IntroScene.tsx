'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { BufferAttribute, Color, type Points } from 'three';
import { colors } from '@/lib/design/tokens';
import { ease } from '@/lib/motion';

const COUNT = 6000;
const BANG = 2.2; // s: expansion
const COOL = 5.0; // s: matter gathers and cools into the Earth
const DIVE = 7.2; // s: the camera dives in; then the overlay fades to the map
const EARTH_R = 2.2;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Seeded random so the scene is the same on every visit. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Rough continents on the sphere (no geography claimed): land, else ocean. */
const isLand = (x: number, y: number, z: number) =>
  Math.sin(x * 2.1 + 0.5) * Math.cos(y * 1.7) + Math.sin(z * 2.6 - 1) * 0.6 > 0.35;

function Particles({ onDone }: { onDone: () => void }) {
  const points = useRef<Points>(null);
  const { camera } = useThree();
  const t0 = useRef<number | null>(null);
  const done = useRef(false);

  const data = useMemo(() => {
    const r = rng(7);
    const dir = new Float32Array(COUNT * 3);
    const speed = new Float32Array(COUNT);
    const target = new Float32Array(COUNT * 3);
    const hot = new Color(colors.parchment);
    const gold = new Color(colors.goldBright);
    const cool = new Float32Array(COUNT * 3);
    const land = new Color(colors.jade);
    const sea = new Color(colors.lapis);
    for (let i = 0; i < COUNT; i++) {
      // Uniform direction on the sphere.
      const u = r() * 2 - 1;
      const a = r() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const [x, y, z] = [s * Math.cos(a), u, s * Math.sin(a)];
      dir.set([x, y, z], i * 3);
      speed[i] = 0.35 + r() * 0.65;
      // Its place on the Earth's surface: another uniform point.
      const u2 = r() * 2 - 1;
      const a2 = r() * Math.PI * 2;
      const s2 = Math.sqrt(1 - u2 * u2);
      const p = [s2 * Math.cos(a2), u2, s2 * Math.sin(a2)] as const;
      target.set(
        p.map((v) => v * EARTH_R),
        i * 3,
      );
      const c = isLand(...p) ? land : sea;
      cool.set([c.r, c.g, c.b], i * 3);
    }
    return { dir, speed, target, cool, hot, gold };
  }, []);

  const positions = useMemo(() => new Float32Array(COUNT * 3), []);
  const tint = useMemo(() => new Float32Array(COUNT * 3), []);

  useEffect(() => {
    const g = points.current?.geometry;
    if (!g) return;
    g.setAttribute('position', new BufferAttribute(positions, 3));
    g.setAttribute('color', new BufferAttribute(tint, 3));
  }, [positions, tint]);

  useFrame((state) => {
    const now = state.clock.elapsedTime;
    if (t0.current === null) t0.current = now;
    const t = now - t0.current;
    const bang = ease(clamp01(t / BANG));
    const gather = ease(clamp01((t - BANG) / (COOL - BANG)));
    const { dir, speed, target, cool, hot, gold } = data;
    for (let i = 0; i < COUNT; i++) {
      const k = i * 3;
      const rOut = 9 * speed[i]! * bang;
      for (let d = 0; d < 3; d++) {
        const out = dir[k + d]! * rOut;
        positions[k + d] = out + (target[k + d]! - out) * gather;
      }
      // White-hot → gold as it expands, gold → land/sea as it cools.
      const warm = bang;
      const r0 = hot.r + (gold.r - hot.r) * warm;
      const g0 = hot.g + (gold.g - hot.g) * warm;
      const b0 = hot.b + (gold.b - hot.b) * warm;
      tint[k] = r0 + (cool[k]! - r0) * gather;
      tint[k + 1] = g0 + (cool[k + 1]! - g0) * gather;
      tint[k + 2] = b0 + (cool[k + 2]! - b0) * gather;
    }
    const g = points.current?.geometry;
    if (g?.attributes.position) {
      g.attributes.position.needsUpdate = true;
      g.attributes.color!.needsUpdate = true;
    }
    if (points.current) points.current.rotation.y = t * 0.12;
    // The dive: from far out down towards the surface.
    const dive = ease(clamp01((t - COOL) / (DIVE - COOL)));
    camera.position.z = 14 - (14 - (EARTH_R + 0.35)) * dive;
    camera.lookAt(0, 0, 0);
    if (t >= DIVE && !done.current) {
      done.current = true;
      onDone();
    }
  });

  return (
    <points ref={points}>
      <bufferGeometry />
      <pointsMaterial
        size={0.045}
        vertexColors
        transparent
        opacity={0.85}
        depthWrite={false}
        sizeAttenuation
      />
    </points>
  );
}

/** The intro's WebGL scene (three.js via react-three-fiber), loaded on demand by IntroButton. */
export default function IntroScene({ onDone }: { onDone: () => void }) {
  return (
    <Canvas
      aria-hidden="true"
      camera={{ position: [0, 0, 14], fov: 50 }}
      dpr={[1, 1.5]}
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      style={{ position: 'absolute', inset: 0 }}
      data-testid="intro-canvas"
    >
      <color attach="background" args={[colors.obsidian]} />
      <Particles onDone={onDone} />
    </Canvas>
  );
}
