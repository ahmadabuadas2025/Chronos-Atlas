/**
 * Adaptive quality (phase 14): while the timeline plays or is dragged, if the median frame
 * time over the last `windowMs` is above `limitMs`, step down one level (fewer effects) and
 * start a new window. Levels: 0 all effects, 1 no travellers, 2 no conquest waves either,
 * 3 no morphing either. Frames outside Play/drag never count (`pause`). Pure.
 */
export const EFFECT_LEVELS = ['all', 'no-travellers', 'no-waves', 'no-morph'] as const;
export const MAX_LEVEL = EFFECT_LEVELS.length - 1;

export class FrameGovernor {
  level = 0;
  private frames: { t: number; dt: number }[] = [];

  constructor(
    private readonly limitMs = 20,
    private readonly windowMs = 2000,
  ) {}

  /** A frame while active; returns the new level when it steps down, else null. */
  frame(now: number, dt: number): number | null {
    this.frames.push({ t: now, dt });
    while (this.frames.length && now - this.frames[0]!.t > this.windowMs) this.frames.shift();
    if (this.level >= MAX_LEVEL) return null;
    // A full window of frames, then its median.
    const first = this.frames[0]!;
    if (now - first.t < this.windowMs * 0.95) return null;
    const sorted = this.frames.map((f) => f.dt).sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)]!;
    if (median <= this.limitMs) return null;
    this.level++;
    this.frames = [];
    return this.level;
  }

  /** Not playing or dragging: the window starts over. */
  pause() {
    this.frames = [];
  }

  reset() {
    this.level = 0;
    this.frames = [];
  }
}
