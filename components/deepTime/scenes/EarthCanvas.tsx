'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  type Mesh,
  type Points,
  ShaderMaterial,
  SphereGeometry,
  type Sprite,
} from 'three';
import { colors } from '@/lib/design/tokens';
import { ease } from '@/lib/motion';
import { FrameGovernor } from '@/lib/motion/adaptive';
import { ACTIVE_MS, dotTexture, IDLE_MS, seeded } from './sceneKit';

/**
 * Scene B (Earth forming, 4.54 → 4.0 bn years ago): the planet gathers out of the Sun's disk,
 * is molten, is struck (the Moon forms from the debris), cools a crust, then holds oceans.
 * Each stage is drawn from its progress (still under reduced motion); with motion the two
 * events (accretion, impact) also play once on arrival.
 */
export interface EarthCanvasProps {
  stage: string;
  progress: number;
  motion: boolean;
  /** CSS px at the bottom covered by the caption bar: the planet is centred above it. */
  inset?: number;
  onLevel?: (level: number) => void;
}

const RP = 1.2; // the planet's radius
const MOON_ORBIT = 2.7;
const DUST = [2600, 1600, 900, 900];
const DEBRIS = 900;
const ACCRETE_S = 5;
const IMPACT_S = 5;

const VERT = /* glsl */ `
varying vec3 vP;
varying vec3 vN;
void main() {
  vP = position;
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAG = /* glsl */ `
uniform float uMolten, uCrust, uOcean, uTime;
uniform vec3 uLight;
varying vec3 vP;
varying vec3 vN;
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
void main() {
  vec3 q = normalize(vP) * 2.6;
  float n = fbm(q + vec3(uTime * 0.04, 0.0, uTime * 0.02));
  vec3 lava = mix(vec3(0.42, 0.07, 0.03), vec3(1.0, 0.58, 0.18), smoothstep(0.35, 0.75, n));
  vec3 rock = mix(vec3(0.16, 0.13, 0.11), vec3(0.34, 0.28, 0.22), smoothstep(0.3, 0.7, n));
  float crack = 1.0 - smoothstep(0.0, 0.035, abs(n - 0.5));
  float lam = 0.25 + 0.75 * max(dot(vN, normalize(uLight)), 0.0);
  vec3 cooled = rock * lam + lava * crack * (1.0 - uCrust) * 1.2;
  vec3 col = mix(lava * (0.7 + 0.3 * lam), cooled, uCrust);
  float sea = smoothstep(0.0, 0.02, 0.36 + 0.2 * uOcean - n) * step(0.001, uOcean);
  col = mix(col, vec3(0.10, 0.22, 0.38) * (0.35 + 0.75 * lam), sea);
  col *= uMolten > 0.0 ? 1.0 : 1.0;
  float rim = pow(1.0 - max(vN.z, 0.0), 3.0);
  col += mix(vec3(0.6, 0.25, 0.08) * uMolten, vec3(0.35, 0.55, 0.85), uOcean) * rim * 0.6;
  gl_FragColor = vec4(col, 1.0);
}`;

function Earth(props: EarthCanvasProps) {
  const { stage, progress, motion, onLevel } = props;
  const { camera, size, invalidate } = useThree();
  const dot = useMemo(() => dotTexture(), []);
  const planet = useRef<Mesh>(null);
  const moon = useRef<Mesh>(null);
  const impactor = useRef<Mesh>(null);
  const flash = useRef<Sprite>(null);
  const dust = useRef<Points>(null);
  const debris = useRef<Points>(null);
  const mat = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        uniforms: {
          uMolten: { value: 1 },
          uCrust: { value: 0 },
          uOcean: { value: 0 },
          uTime: { value: 0 },
          uLight: { value: [-0.7, 0.35, 0.6] },
        },
      }),
    [],
  );
  const sphere = useMemo(() => new SphereGeometry(1, 96, 48), []);

  // The disk (dust lanes around the Sun) and the impact debris, seeded.
  const model = useMemo(() => {
    const rnd = seeded(4540);
    const n = DUST[0]!;
    const disk = new Float32Array(n * 3);
    const target = new Float32Array(n * 3);
    const captured = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      // A ring around the Sun (off to the start side and behind): radius 7 ± 2.5.
      const a = rnd() * Math.PI * 2;
      const r = 7 + (rnd() - 0.5) * 5;
      disk[i * 3] = -7 + Math.cos(a) * r;
      disk[i * 3 + 1] = (rnd() - 0.5) * 0.35;
      disk[i * 3 + 2] = -5 + Math.sin(a) * r * 0.45;
      const near = Math.hypot(disk[i * 3]!, disk[i * 3 + 2]!) < 3.2;
      captured[i] = near || rnd() < 0.18 ? 1 : 0;
      const u = rnd() * 2 - 1;
      const t = rnd() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u) * RP * 0.95;
      target[i * 3] = Math.cos(t) * s;
      target[i * 3 + 1] = u * RP * 0.95;
      target[i * 3 + 2] = Math.sin(t) * s;
    }
    const deb = new Float32Array(DEBRIS * 4); // angle, radius, height, speed
    for (let i = 0; i < DEBRIS; i++) {
      deb[i * 4] = rnd() * Math.PI * 2;
      deb[i * 4 + 1] = MOON_ORBIT + (rnd() - 0.5) * 1.1;
      deb[i * 4 + 2] = (rnd() - 0.5) * 0.25;
      deb[i * 4 + 3] = 0.6 + rnd() * 0.8;
    }
    const g1 = new BufferGeometry();
    g1.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
    const g2 = new BufferGeometry();
    g2.setAttribute('position', new BufferAttribute(new Float32Array(DEBRIS * 3), 3));
    return { disk, target, captured, deb, g1, g2 };
  }, []);

  const st = useRef({
    stage,
    arrived: performance.now(),
    shown: progress,
    level: 0,
    lastChange: performance.now(),
    spin: 0,
  });
  const governor = useMemo(() => new FrameGovernor(22, 2000), []);

  useEffect(() => {
    const s = st.current;
    if (s.stage !== stage) {
      s.stage = stage;
      s.arrived = performance.now();
    }
    s.lastChange = performance.now();
    invalidate();
  }, [stage, progress, invalidate]);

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
    if (motion) s.spin += Math.min(dt, 0.05);
    s.shown = motion ? s.shown + (progress - s.shown) * Math.min(1, dt * 8) : progress;
    const since = (now - s.arrived) / 1000;
    const p = s.shown;

    // Per stage: how far the accretion and the impact have gone, and the surface.
    let accrete = 1;
    let impact = 1;
    let molten = 1;
    let crust = 0;
    let ocean = 0;
    if (stage === 'earth-forms') {
      accrete = motion ? Math.max(Math.min(1, since / ACCRETE_S), p) : 0.7;
      impact = 0;
      molten = 0.8;
    } else if (stage === 'molten-earth') impact = 0;
    else if (stage === 'moon-impact') impact = motion ? Math.min(1, since / IMPACT_S) : 0.7;
    else if (stage === 'crust-cools') {
      crust = 0.3 + 0.7 * p;
      molten = 1 - crust;
    } else if (stage === 'first-oceans') {
      crust = 1;
      molten = 0;
      ocean = 0.35 + 0.65 * p;
    }
    const before = stage === 'earth-forms' || stage === 'molten-earth';
    const u = mat.uniforms;
    u.uMolten!.value = molten;
    u.uCrust!.value = crust;
    u.uOcean!.value = ocean;
    u.uTime!.value = s.spin;

    // The planet grows out of the disk; the disk thins as it is swept up.
    const grow = stage === 'earth-forms' ? ease(Math.min(1, accrete * 1.25)) : 1;
    if (planet.current) {
      planet.current.scale.setScalar(RP * Math.max(0.02, grow));
      planet.current.rotation.y = s.spin * 0.05;
    }
    const nDust = DUST[s.level] ?? DUST[0]!;
    const pos = model.g1.attributes.position!.array as Float32Array;
    const dustOn = stage === 'earth-forms';
    if (dust.current) dust.current.visible = dustOn;
    if (dustOn) {
      const k = ease(accrete);
      const swirl = s.spin * 0.03;
      for (let i = 0; i < nDust; i++) {
        const o = i * 3;
        let x = model.disk[o]! + 7;
        let z = model.disk[o + 2]! + 5;
        const c = Math.cos(swirl);
        const sn = Math.sin(swirl);
        [x, z] = [x * c - (z / 0.45) * sn * 0.45, x * sn * 0.45 + z * c];
        x -= 7;
        z -= 5;
        const w = model.captured[i] ? k : 0;
        pos[o] = x + (model.target[o]! - x) * w;
        pos[o + 1] = model.disk[o + 1]! + (model.target[o + 1]! - model.disk[o + 1]!) * w;
        pos[o + 2] = z + (model.target[o + 2]! - z) * w;
      }
      model.g1.setDrawRange(0, nDust);
      model.g1.attributes.position!.needsUpdate = true;
      const m = dust.current?.material as { opacity: number } | undefined;
      if (m) m.opacity = 0.85 - 0.5 * k;
    }

    // The impact: the body comes in, a flash, a ring of debris, which gathers into the Moon.
    const hit = 0.3;
    if (impactor.current) {
      const a = Math.min(1, impact / hit);
      impactor.current.visible = stage === 'moon-impact' && impact < hit;
      impactor.current.position.set(4.2 - 3.3 * a, 2.6 - 2.0 * a, -0.5 + 0.8 * a);
    }
    if (flash.current) {
      const f = stage === 'moon-impact' ? Math.max(0, 1 - Math.abs(impact - hit) / 0.12) : 0;
      flash.current.visible = f > 0 && s.level < 3;
      flash.current.material.opacity = f;
      flash.current.scale.setScalar(1 + 3 * f);
    }
    const debrisOn = stage === 'moon-impact' && impact > hit && impact < 0.98;
    if (debris.current) debris.current.visible = debrisOn;
    if (debrisOn) {
      const t = (impact - hit) / (1 - hit); // 0: thrown out, 1: gathered
      const dp = model.g2.attributes.position!.array as Float32Array;
      const moonA = 0.6;
      for (let i = 0; i < DEBRIS; i++) {
        const spread = Math.min(1, t * 2.2);
        const ang0 = model.deb[i * 4]!;
        const gather = ease(Math.max(0, (t - 0.45) / 0.55));
        const ang = ang0 * (1 - gather) + moonA * gather + s.spin * 0.08 * model.deb[i * 4 + 3]!;
        const r = (RP + (model.deb[i * 4 + 1]! - RP) * spread) * (1 - gather) + MOON_ORBIT * gather;
        dp[i * 3] = Math.cos(ang) * r;
        dp[i * 3 + 1] = model.deb[i * 4 + 2]! * (1 - gather);
        dp[i * 3 + 2] = Math.sin(ang) * r * 0.5;
      }
      model.g2.attributes.position!.needsUpdate = true;
    }
    if (moon.current) {
      const show = !before && (stage !== 'moon-impact' || impact > 0.75);
      moon.current.visible = show;
      const a = 0.6 + s.spin * 0.04;
      moon.current.position.set(Math.cos(a) * MOON_ORBIT, 0.1, Math.sin(a) * MOON_ORBIT * 0.5);
      const g = stage === 'moon-impact' ? Math.min(1, (impact - 0.75) / 0.25) : 1;
      moon.current.scale.setScalar(0.32 * Math.max(0.05, g));
    }

    // Above the caption bar.
    // The planet and the Moon's orbit (about 3.2 units across) fit the space above the caption.
    const tan = Math.tan((45 / 2) * (Math.PI / 180));
    const inset = Math.min(props.inset ?? 0, size.height * 0.6);
    const free = Math.max(1, size.height - inset);
    const aspect = size.width / Math.max(1, size.height);
    const dist = Math.max(5.5, (3.4 * size.height) / (free * 2 * tan), 6.4 / (2 * tan * aspect));
    const off = -(inset / 2) * ((2 * dist * tan) / size.height);
    camera.position.set(0, off, dist);
    camera.lookAt(0, off, 0);

    const busy =
      Math.abs(progress - s.shown) > 1e-4 ||
      (motion && now - s.lastChange < IDLE_MS) ||
      (motion && since < Math.max(ACCRETE_S, IMPACT_S) + 0.5);
    if (busy) invalidate();
  });

  return (
    <>
      <sprite position={[-9, 2.2, -9]} scale={[7, 7, 1]}>
        <spriteMaterial
          map={dot}
          color={new Color(colors.goldBright)}
          blending={AdditiveBlending}
          transparent
          depthWrite={false}
        />
      </sprite>
      <mesh ref={planet} geometry={sphere} material={mat} />
      <mesh ref={moon} geometry={sphere} visible={false}>
        <meshLambertMaterial color="#9a958c" emissive="#1c1a17" />
      </mesh>
      <mesh ref={impactor} geometry={sphere} scale={0.42} visible={false}>
        <meshLambertMaterial color="#7a5a3c" emissive="#2a1408" />
      </mesh>
      <sprite ref={flash} position={[0.75, 0.75, 0.6]} visible={false}>
        <spriteMaterial
          map={dot}
          color={new Color('#fff1cc')}
          blending={AdditiveBlending}
          transparent
          depthWrite={false}
        />
      </sprite>
      <points ref={dust} geometry={model.g1} visible={false}>
        <pointsMaterial
          size={0.07}
          map={dot}
          color={colors.parchment}
          transparent
          opacity={0.85}
          depthWrite={false}
          blending={AdditiveBlending}
          sizeAttenuation
        />
      </points>
      <points ref={debris} geometry={model.g2} visible={false}>
        <pointsMaterial
          size={0.08}
          map={dot}
          color="#d9b48a"
          transparent
          opacity={0.9}
          depthWrite={false}
          blending={AdditiveBlending}
          sizeAttenuation
        />
      </points>
      <ambientLight intensity={0.25} />
      <directionalLight position={[-6, 3, 5]} intensity={2.2} />
    </>
  );
}

/** Scene B in WebGL; loaded on demand by DeepTimeStage. */
export default function EarthCanvas(props: EarthCanvasProps) {
  return (
    <Canvas
      aria-hidden="true"
      camera={{ position: [0, -1.1, 7.4], fov: 45 }}
      dpr={[1, 1.5]}
      frameloop="demand"
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      style={{ position: 'absolute', inset: 0 }}
      data-testid="earth-canvas"
    >
      <color attach="background" args={[colors.obsidian]} />
      <Earth {...props} />
    </Canvas>
  );
}
