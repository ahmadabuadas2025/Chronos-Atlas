'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  type Points,
} from 'three';
import { colors } from '@/lib/design/tokens';
import { ease } from '@/lib/motion';
import { FrameGovernor, MAX_LEVEL } from '@/lib/motion/adaptive';
import {
  buildCosmos,
  CAMERA,
  MAX_GLOW,
  MAX_PARTICLES,
  PARTICLES_BY_LEVEL,
  place,
  type CosmosStage,
} from './cosmosModel';

const BANG_S = 2.4; // the expansion, played once on reaching the Big Bang
const BLEND_S = 0.9; // cross-fade of positions between two stages
const ACTIVE_MS = 400; // frames count for adaptive quality this long after a change
/** After the last change the slow rotation goes on this long, then the scene rests (no frames). */
const IDLE_MS = 8000;

export interface CosmosCanvasProps {
  stage: string;
  progress: number;
  /** Before the Big Bang (the track starts at 13.82 bn years ago): a single point. */
  beforeStart: boolean;
  motion: boolean;
  /** Reported when adaptive quality steps down (0 … 3). */
  onLevel?: (level: number) => void;
}

/** A soft round dot for the points (so they are not squares). */
function dotTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.65)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

function Cosmos({ stage, progress, beforeStart, motion, onLevel }: CosmosCanvasProps) {
  const model = useMemo(() => buildCosmos(MAX_PARTICLES), []);
  const dot = useMemo(() => dotTexture(), []);
  const { camera, invalidate } = useThree();
  const main = useRef<Points>(null);
  const glow = useRef<Points>(null);

  const buffers = useMemo(() => {
    const pos = new Float32Array(MAX_PARTICLES * 3);
    const col = new Float32Array(MAX_PARTICLES * 3);
    const from = new Float32Array(MAX_PARTICLES * 3);
    const fromCol = new Float32Array(MAX_PARTICLES * 3);
    const gPos = new Float32Array(MAX_GLOW * 3);
    const gCol = new Float32Array(MAX_GLOW * 3);
    const g1 = new BufferGeometry();
    g1.setAttribute('position', new BufferAttribute(pos, 3));
    g1.setAttribute('color', new BufferAttribute(col, 3));
    const g2 = new BufferGeometry();
    g2.setAttribute('position', new BufferAttribute(gPos, 3));
    g2.setAttribute('color', new BufferAttribute(gCol, 3));
    return { pos, col, from, fromCol, gPos, gCol, g1, g2 };
  }, []);

  // Stage changes: freeze where everything is, then blend to the new stage.
  const st = useRef({
    stage: stage as CosmosStage,
    blend: 1,
    blendStart: 0,
    bangStart: null as number | null,
    shown: progress,
    level: 0,
    lastChange: 0,
    spin: 0,
  });
  const governor = useMemo(() => new FrameGovernor(22, 2000), []);
  const scratch = useMemo(() => ({ p: new Float32Array(3), c: new Float32Array(3) }), []);

  useEffect(() => {
    const s = st.current;
    if (s.stage !== stage) {
      buffers.from.set(buffers.pos);
      buffers.fromCol.set(buffers.col);
      s.stage = stage as CosmosStage;
      s.blend = motion ? 0 : 1;
      s.blendStart = -1;
      s.bangStart = null;
    }
    s.lastChange = performance.now();
    invalidate();
  }, [stage, progress, beforeStart, motion, buffers, invalidate]);

  useFrame((state, dt) => {
    const s = st.current;
    const now = state.clock.elapsedTime;
    // Adaptive quality: only frames while the timeline moves count.
    if (motion && performance.now() - s.lastChange < ACTIVE_MS) {
      const stepped = governor.frame(performance.now(), dt * 1000);
      if (stepped !== null) {
        s.level = stepped;
        onLevel?.(stepped);
      }
    } else governor.pause();

    if (s.blendStart < 0) s.blendStart = now;
    s.blend = motion ? Math.min(1, (now - s.blendStart) / BLEND_S) : 1;
    const b = ease(s.blend);
    // Scrubbing jumps; the picture follows smoothly (at once without motion).
    s.shown = motion ? s.shown + (progress - s.shown) * Math.min(1, dt * 8) : progress;

    let bang = 1;
    if (s.stage === 'cosmos-big-bang') {
      if (beforeStart) {
        bang = 0;
        s.bangStart = null;
      } else if (motion) {
        if (s.bangStart === null) s.bangStart = now;
        bang = ease(Math.min(1, (now - s.bangStart) / BANG_S));
      }
    }
    // Slow rotation, from its own clock (so it does not jump after the scene has rested).
    if (motion) s.spin += Math.min(dt, 0.05);
    const input = { progress: s.shown, clock: motion ? s.spin : 0, bang };
    const n = PARTICLES_BY_LEVEL[s.level] ?? PARTICLES_BY_LEVEL[0];
    const glowOn = s.level < MAX_LEVEL;
    const { pos, col, from, fromCol, gPos, gCol } = buffers;
    let gi = 0;
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      const w = place(model, s.stage, i, input, scratch.p, scratch.c, 0);
      for (let d = 0; d < 3; d++) {
        pos[o + d] = from[o + d]! + (scratch.p[d]! - from[o + d]!) * b;
        col[o + d] = fromCol[o + d]! + (scratch.c[d]! - fromCol[o + d]!) * b;
      }
      if (glowOn && w > 0 && gi < MAX_GLOW) {
        gPos.set([pos[o]!, pos[o + 1]!, pos[o + 2]!], gi * 3);
        gCol.set([col[o]! * w, col[o + 1]! * w, col[o + 2]! * w], gi * 3);
        gi++;
      }
    }
    buffers.g1.setDrawRange(0, n);
    buffers.g2.setDrawRange(0, gi);
    buffers.g1.attributes.position!.needsUpdate = true;
    buffers.g1.attributes.color!.needsUpdate = true;
    buffers.g2.attributes.position!.needsUpdate = true;
    buffers.g2.attributes.color!.needsUpdate = true;

    // Camera: eased towards the stage's framing.
    const cam = CAMERA[s.stage];
    const k = motion ? Math.min(1, dt * 2.5) : 1;
    const ty = Math.sin(cam.tilt) * cam.z;
    const tz = Math.cos(cam.tilt) * cam.z;
    camera.position.y += (ty - camera.position.y) * k;
    camera.position.z += (tz - camera.position.z) * k;
    // The caption bar covers the bottom of the panel: the subject sits above it.
    camera.lookAt(0, -0.2 * cam.z, 0);
    if (main.current) main.current.rotation.y = motion ? s.spin * 0.02 : 0.4;
    if (glow.current && main.current) glow.current.rotation.y = main.current.rotation.y;
    // Without motion, draw until the blend and camera have settled, then stop.
    // Frames only while something moves: a blend, the Big Bang, a scrub catching up, the
    // camera settling, or (with motion) the slow rotation for a while after the last change.
    const busy =
      s.blend < 1 ||
      (s.stage === 'cosmos-big-bang' && bang > 0 && bang < 1) ||
      Math.abs(progress - s.shown) > 1e-4 ||
      Math.abs(ty - camera.position.y) > 1e-3 ||
      Math.abs(tz - camera.position.z) > 1e-3 ||
      (motion && performance.now() - s.lastChange < IDLE_MS);
    if (busy) invalidate();
  });

  return (
    <>
      <points ref={main} geometry={buffers.g1}>
        <pointsMaterial
          size={0.11}
          map={dot}
          vertexColors
          transparent
          opacity={0.9}
          depthWrite={false}
          blending={AdditiveBlending}
          sizeAttenuation
        />
      </points>
      <points ref={glow} geometry={buffers.g2}>
        <pointsMaterial
          size={0.55}
          map={dot}
          vertexColors
          transparent
          opacity={0.75}
          depthWrite={false}
          blending={AdditiveBlending}
          sizeAttenuation
        />
      </points>
    </>
  );
}

/** Scene A (the cosmos) in WebGL; loaded on demand by DeepTimeStage. */
export default function CosmosCanvas(props: CosmosCanvasProps) {
  return (
    <Canvas
      aria-hidden="true"
      camera={{ position: [0, 0, 14], fov: 50 }}
      dpr={[1, 1.5]}
      frameloop="demand"
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      style={{ position: 'absolute', inset: 0 }}
      data-testid="cosmos-canvas"
    >
      <color attach="background" args={[colors.obsidian]} />
      <Cosmos {...props} />
    </Canvas>
  );
}
