import { describe, expect, it } from 'vitest';
import {
  allCenturies,
  centuriesOf,
  centuryBounds,
  centuryCap,
  centuryOf,
  FIRST_CENTURY,
  LAST_CENTURY,
  stepCentury,
  tiersForSpan,
} from './century';

describe('centuries (no year 0)', () => {
  it('numbers centuries as people say them', () => {
    expect(centuryOf(1)).toBe(1);
    expect(centuryOf(100)).toBe(1);
    expect(centuryOf(101)).toBe(2);
    expect(centuryOf(632)).toBe(7);
    expect(centuryOf(-1)).toBe(-1);
    expect(centuryOf(-100)).toBe(-1);
    expect(centuryOf(-101)).toBe(-2);
    expect(centuryOf(-5000)).toBe(-50);
    expect(() => centuryOf(0)).toThrow();
    expect(centuryBounds(-50)).toEqual([-5000, -4901]);
    expect(centuryBounds(-1)).toEqual([-100, -1]);
    expect(centuryBounds(1)).toEqual([1, 100]);
    expect(centuryBounds(21)).toEqual([2001, 2100]);
    expect(stepCentury(-1, 1)).toBe(1);
    expect(stepCentury(1, -1)).toBe(-1);
  });
  it('covers 5000 BCE to the present without gaps', () => {
    const all = allCenturies();
    expect(all[0]).toBe(FIRST_CENTURY);
    expect(all.at(-1)).toBe(LAST_CENTURY);
    expect(all).not.toContain(0);
    expect(all.length).toBe(71);
    expect(centuriesOf(-150, 50)).toEqual([-2, -1, 1]);
  });
  it('tiers by zoom and caps by era', () => {
    expect(tiersForSpan(7000)).toBe(1);
    expect(tiersForSpan(400)).toBe(2);
    expect(tiersForSpan(100)).toBe(3);
    expect(centuryCap(-40)).toBe(10);
    expect(centuryCap(-11)).toBe(10);
    expect(centuryCap(-10)).toBe(70);
    expect(centuryCap(7)).toBe(70);
  });
});
