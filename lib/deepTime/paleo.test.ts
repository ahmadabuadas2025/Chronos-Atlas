import { describe, expect, it } from 'vitest';
import manifest from '@/public/data/paleo/manifest.json';
import {
  dimAt,
  effectActive,
  effectProgress,
  flatAt,
  mercY,
  seaLevelAt,
  snapshotPair,
  type EffectLike,
  type PaleoManifest,
} from './paleo';

const m = manifest as unknown as PaleoManifest;

describe('paleogeography snapshots', () => {
  it('every 50 Myr from 1 Ga, every 10 Myr from 250 Ma, every 1 Myr from 10 Ma', () => {
    const t = m.model.times;
    expect(t[0]).toBe(1000);
    expect(t.at(-1)).toBe(0);
    for (let i = 1; i < t.length; i++) {
      const step = t[i - 1]! - t[i]!;
      const at = t[i - 1]!;
      expect(step).toBe(at > 250 ? 50 : at > 10 ? 10 : 1);
    }
  });
  it('none before the model starts (continent shapes unknown)', () => {
    expect(snapshotPair(m.model.times, 1.2e9)).toBeNull();
    expect(snapshotPair(m.model.times, 1e9)).toEqual({ older: 1000, younger: 950, mix: 0 });
  });
  it('blends linearly between the two around the time', () => {
    expect(snapshotPair(m.model.times, 975e6)).toEqual({ older: 1000, younger: 950, mix: 0.5 });
    expect(snapshotPair(m.model.times, 245e6)).toEqual({ older: 250, younger: 240, mix: 0.5 });
    const p = snapshotPair(m.model.times, 5.5e6)!;
    expect([p.older, p.younger]).toEqual([6, 5]);
    expect(p.mix).toBeCloseTo(0.5);
    expect(snapshotPair(m.model.times, 20_000)).toEqual({ older: 1, younger: 0, mix: 0.98 });
  });
});

describe('sea level (Spratt & Lisiecki 2016)', () => {
  it('takes the row at or before the moment, never interpolated', () => {
    const r = m.sea_level.rows;
    expect(seaLevelAt(r, 21_000)!.ka).toBe(21);
    expect(seaLevelAt(r, 20_001)!.ka).toBe(21);
    expect(seaLevelAt(r, 12_026)!.ka).toBe(13);
    expect(seaLevelAt(r, 21_000)!.m).toBeLessThan(-100);
    expect(seaLevelAt(r, 9e6)).toBeNull();
  });
});

const ext: EffectLike = { id: 'x', kind: 'extinction', start: 251.941e6, end: null };
const span: EffectLike = { id: 's', kind: 'snowball', start: 716.5e6, end: 635e6 };
const site: EffectLike = { id: 'j', kind: 'site', start: 315_000, end: null };

describe('globe effects', () => {
  it('spans hold between their dates; points hold briefly or (sites) from then on', () => {
    expect(effectActive(span, 700e6)).toBe(true);
    expect(effectActive(span, 600e6)).toBe(false);
    expect(effectActive(ext, 251e6)).toBe(true);
    expect(effectActive(ext, 220e6)).toBe(false);
    expect(effectActive(site, 400_000)).toBe(false);
    expect(effectActive(site, 20_000)).toBe(true);
  });
  it('dims most at an extinction, then clears', () => {
    expect(dimAt([ext], 251.941e6)).toBeCloseTo(1);
    expect(dimAt([ext], 240e6)).toBeGreaterThan(0);
    expect(dimAt([ext], 220e6)).toBe(0);
    expect(effectProgress(span, 675.75e6)).toBeCloseTo(0.5);
  });
  it('flattens into the map in the 2,000 years before 10,000 BCE', () => {
    expect(flatAt(20_000)).toBe(0);
    expect(flatAt(13_025)).toBeCloseTo(0.5);
    expect(flatAt(12_025)).toBe(1);
    expect(mercY(0)).toBeCloseTo(0);
  });
});
