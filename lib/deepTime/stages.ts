/**
 * Deep-time scenes: which stage the timeline is in (pure, client-safe, tested).
 *
 * The scenes replace the map before 10,000 BCE (12,025 years ago, by the same count that puts
 * 5000 BCE at 7,025). Stages come from `data/deep_time_stages.json`, oldest first; a stage
 * lasts until the next one begins, and a `moment` stage (first light, 380,000 years after the
 * Big Bang: far too short to see on a 13.8-billion-year scale) shows only at its exact time,
 * which the stage buttons and stories set.
 */
import type { TimePoint } from '@/lib/time/types';
import { PRESENT_YEAR } from '@/lib/time/types';

/** 10,000 BCE in years ago: the map takes over from here on. */
export const SCENE_END_YEARS_AGO = PRESENT_YEAR + 10_000 - 1;

/** The scenes show before 10,000 BCE (years ago greater than 12,025). */
export function showsScene(t: TimePoint): boolean {
  return t.kind === 'ago' && t.yearsAgo > SCENE_END_YEARS_AGO;
}

export type SceneId = 'cosmos' | 'earth-forming' | 'changing-earth';

/** What the picker needs from a stage record. */
export interface StageLike {
  id: string;
  scene: SceneId;
  /** Years ago at which it begins. */
  start: number;
  moment: boolean;
}

export interface StageAt<S extends StageLike> {
  stage: S;
  index: number;
  /** 0 at the stage's start, 1 at the next stage's start (log of years ago); 0 for a moment. */
  progress: number;
  /** Years ago at which it ends (the next stage's start, or 10,000 BCE). */
  end: number;
}

const log = Math.log10;

/** The next stage that is not a moment (a moment never ends another stage). */
function nextStart<S extends StageLike>(stages: readonly S[], i: number): number {
  for (let k = i + 1; k < stages.length; k++) if (!stages[k]!.moment) return stages[k]!.start;
  return SCENE_END_YEARS_AGO;
}

/**
 * The stage at `yearsAgo` (stages oldest first). Before the first stage (the track starts just
 * before the Big Bang) the first stage shows at progress 0.
 */
export function stageAt<S extends StageLike>(
  stages: readonly S[],
  yearsAgo: number,
): StageAt<S> | null {
  if (!stages.length) return null;
  const m = stages.findIndex((s) => s.moment && s.start === yearsAgo);
  if (m >= 0) return { stage: stages[m]!, index: m, progress: 0, end: stages[m]!.start };
  let i = -1;
  for (let k = 0; k < stages.length; k++) {
    const s = stages[k]!;
    if (s.moment) continue;
    // A stage that shares its start with a moment begins just after that moment.
    if (s.start >= yearsAgo) i = k;
  }
  if (i < 0) i = stages.findIndex((s) => !s.moment);
  const stage = stages[i]!;
  const end = nextStart(stages, i);
  const span = log(stage.start) - log(Math.max(end, 1));
  const progress =
    span > 0 ? Math.min(1, Math.max(0, (log(stage.start) - log(Math.max(yearsAgo, 1))) / span)) : 0;
  return { stage, index: i, progress, end };
}

/**
 * Years ago to set to show a stage (the stage buttons and stories): its start, or one year
 * after it when a moment begins at the same time (so the moment does not take its place).
 */
export function stageAnchor<S extends StageLike>(stages: readonly S[], stage: S): number {
  if (stage.moment) return stage.start;
  const shared = stages.some((s) => s.moment && s.start === stage.start);
  return shared ? stage.start - 1 : stage.start;
}
