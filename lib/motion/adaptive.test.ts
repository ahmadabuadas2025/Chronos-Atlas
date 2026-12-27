import { describe, expect, it } from 'vitest';
import { FrameGovernor, MAX_LEVEL } from './adaptive';

function run(g: FrameGovernor, from: number, ms: number, dt: number) {
  const steps: number[] = [];
  for (let t = from; t < from + ms; t += dt) {
    const l = g.frame(t, dt);
    if (l !== null) steps.push(l);
  }
  return steps;
}

describe('FrameGovernor', () => {
  it('keeps every effect at 60 fps', () => {
    expect(run(new FrameGovernor(), 0, 10_000, 16.7)).toEqual([]);
  });
  it('slow frames step down once per 2 s, in order, and stop at the last level', () => {
    const g = new FrameGovernor();
    expect(run(g, 0, 1900, 33)).toEqual([]); // not a full window yet
    expect(run(g, 1900, 10_000, 33)).toEqual([1, 2, MAX_LEVEL]);
    expect(g.level).toBe(MAX_LEVEL);
  });
  it('a short stall does not count (median, not mean)', () => {
    const g = new FrameGovernor();
    let t = 0;
    for (let i = 0; i < 200; i++) {
      const dt = i % 10 === 0 ? 120 : 16.7;
      t += dt;
      expect(g.frame(t, dt)).toBeNull();
    }
  });
  it('pausing starts the window over', () => {
    const g = new FrameGovernor();
    run(g, 0, 1500, 33);
    g.pause();
    expect(run(g, 5000, 1500, 33)).toEqual([]);
  });
});
