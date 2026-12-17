import type { ColorToken } from '@/lib/design/tokens';

/**
 * Recorded-history eras that shape the timeline (5000 BCE – 2026). Boundaries are
 * conventional, rounded, and Eurasia-centred; they set the scale, not historical claims.
 *
 * - weight: share of the recorded-history zone (normalized), so busier periods get more room.
 * - step: keyboard step in years. Every boundary is a multiple of the steps on both sides.
 */
export interface HistoryEra {
  id: string;
  /** messages key for the name */
  labelKey: string;
  /** First calendar year (BCE negative). */
  start: number;
  /** Last calendar year; the next era starts here. */
  end: number;
  weight: number;
  step: number;
  color: ColorToken;
}

export const HISTORY_ERAS: readonly HistoryEra[] = [
  {
    id: 'neolithic',
    labelKey: 'eras.neolithic',
    start: -5000,
    end: -3000,
    weight: 0.6,
    step: 50,
    color: 'bronze',
  },
  {
    id: 'bronze',
    labelKey: 'eras.bronze',
    start: -3000,
    end: -1200,
    weight: 1,
    step: 25,
    color: 'terracotta',
  },
  {
    id: 'iron',
    labelKey: 'eras.iron',
    start: -1200,
    end: -500,
    weight: 0.9,
    step: 10,
    color: 'porphyry',
  },
  {
    id: 'classical',
    labelKey: 'eras.classical',
    start: -500,
    end: 500,
    weight: 1.4,
    step: 10,
    color: 'lapis',
  },
  {
    id: 'postClassical',
    labelKey: 'eras.postClassical',
    start: 500,
    end: 1500,
    weight: 1.8,
    step: 5,
    color: 'jade',
  },
  {
    id: 'earlyModern',
    labelKey: 'eras.earlyModern',
    start: 1500,
    end: 1800,
    weight: 1.2,
    step: 1,
    color: 'terracotta',
  },
  {
    id: 'modern',
    labelKey: 'eras.modern',
    start: 1800,
    end: 2026,
    weight: 1.3,
    step: 1,
    color: 'gold',
  },
];
