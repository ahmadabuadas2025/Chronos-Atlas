import { describe, expect, it } from 'vitest';
import stagesJson from '@/data/deep_time_stages.json';
import { SCENE_END_YEARS_AGO, showsScene, stageAnchor, stageAt, type StageLike } from './stages';

const stages: StageLike[] = stagesJson.map((s) => ({
  id: s.id,
  scene: s.scene as StageLike['scene'],
  start: s.start.ago!,
  moment: s.moment,
}));
const at = (ago: number) => stageAt(stages, ago)!;

describe('deep-time scenes: when they show', () => {
  it('before 10,000 BCE only (12,025 years ago, no year 0)', () => {
    expect(SCENE_END_YEARS_AGO).toBe(12_025);
    expect(showsScene({ kind: 'ago', yearsAgo: 12_026 })).toBe(true);
    expect(showsScene({ kind: 'ago', yearsAgo: 12_025 })).toBe(false);
    expect(showsScene({ kind: 'ago', yearsAgo: 8_000 })).toBe(false);
    expect(showsScene({ kind: 'year', year: -5000 })).toBe(false);
    expect(showsScene({ kind: 'ago', yearsAgo: 13_820_000_000 })).toBe(true);
  });
});

describe('deep-time scenes: picking the stage', () => {
  it('the stages of the three scenes in order, from the records', () => {
    expect(stages.filter((s) => s.scene === 'earth-forming').map((s) => s.id)).toEqual([
      'earth-forms',
      'molten-earth',
      'moon-impact',
      'crust-cools',
      'first-oceans',
    ]);
    expect(stages.filter((s) => s.scene === 'changing-earth')).toHaveLength(11);
    expect(stages.filter((s) => s.scene === 'cosmos').map((s) => s.id)).toEqual([
      'cosmos-big-bang',
      'cosmos-first-light',
      'cosmos-dark-ages',
      'cosmos-first-stars',
      'cosmos-first-galaxies',
      'cosmos-milky-way',
      'cosmos-sun',
    ]);
  });

  it('before the Big Bang (the track starts at 13.82 bn): the Big Bang at progress 0', () => {
    expect(at(13_820_000_000)).toMatchObject({ stage: { id: 'cosmos-big-bang' }, progress: 0 });
    expect(at(13_787_000_000).stage.id).toBe('cosmos-big-bang');
    expect(at(13_786_700_000).stage.id).toBe('cosmos-big-bang');
  });

  it('first light is a moment: only at 380,000 years after the Big Bang exactly', () => {
    expect(at(13_786_620_000)).toMatchObject({ stage: { id: 'cosmos-first-light' }, progress: 0 });
    expect(at(13_786_619_999).stage.id).toBe('cosmos-dark-ages');
    // The moment never ends the Big Bang stage early: its end is the dark ages' start.
    expect(at(13_786_700_000).end).toBe(13_786_620_000);
  });

  it('timeline steps (3 significant digits) land in the stages that last long enough', () => {
    expect(at(13_800_000_000).stage.id).toBe('cosmos-big-bang');
    expect(at(13_700_000_000).stage.id).toBe('cosmos-first-stars');
    expect(at(13_500_000_000).stage.id).toBe('cosmos-first-galaxies');
    expect(at(13_000_000_000).stage.id).toBe('cosmos-milky-way');
    expect(at(4_600_000_000).stage.id).toBe('cosmos-milky-way');
    expect(at(4_560_000_000).stage.id).toBe('cosmos-sun');
  });

  it('progress runs 0 → 1 across a stage on the log scale', () => {
    const mw = at(13_000_000_000);
    expect(mw.progress).toBe(0);
    expect(mw.end).toBe(4_567_300_000);
    const mid = at(Math.round(Math.sqrt(13_000_000_000 * 4_567_300_000)));
    expect(mid.progress).toBeCloseTo(0.5, 3);
    expect(at(4_567_300_001).progress).toBeLessThan(1);
    expect(at(4_567_300_001).progress).toBeGreaterThan(0.999);
  });

  it('a stage’s anchor time shows that stage', () => {
    for (const s of stages) expect(at(stageAnchor(stages, s)).stage.id).toBe(s.id);
  });

  it('no stages: nothing to show', () => {
    expect(stageAt([], 1e9)).toBeNull();
  });
});
