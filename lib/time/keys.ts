/**
 * Keyboard model of the timeline slider (WAI-ARIA slider pattern, direction-aware).
 * In right-to-left layouts time runs from right (past) to left (present), so the
 * horizontal arrows swap: the arrow pointing towards the present always moves later.
 */
import { END, START, stepTime } from './scale';
import type { TimePoint } from './types';

export type SliderAction = { steps: number } | { to: 'start' | 'end' };

export const PAGE_STEPS = 10;

export function keyToAction(key: string, dir: 'ltr' | 'rtl'): SliderAction | null {
  const later = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
  const earlier = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
  switch (key) {
    case later:
    case 'ArrowUp':
      return { steps: 1 };
    case earlier:
    case 'ArrowDown':
      return { steps: -1 };
    case 'PageUp':
      return { steps: PAGE_STEPS };
    case 'PageDown':
      return { steps: -PAGE_STEPS };
    case 'Home':
      return { to: 'start' };
    case 'End':
      return { to: 'end' };
    default:
      return null;
  }
}

export function applyAction(t: TimePoint, action: SliderAction): TimePoint {
  if ('to' in action) return action.to === 'start' ? START : END;
  return stepTime(t, action.steps > 0 ? 1 : -1, Math.abs(action.steps));
}
