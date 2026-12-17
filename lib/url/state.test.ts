import { describe, expect, it } from 'vitest';
import { addYears } from '@/lib/time/types';
import { DEFAULT_STATE, parseTime, parseUrlState, serializeTime, serializeUrlState } from './state';

describe('parseTime', () => {
  it('parses CE, BCE and years-ago values', () => {
    expect(parseTime('632')).toEqual({ kind: 'year', year: 632 });
    expect(parseTime('-500')).toEqual({ kind: 'year', year: -500 });
    expect(parseTime('66000000ya')).toEqual({ kind: 'ago', yearsAgo: 66_000_000 });
  });

  it('rejects year 0, out-of-range and malformed values', () => {
    expect(parseTime('0')).toBeNull();
    expect(parseTime('2027')).toBeNull();
    expect(parseTime('-5001')).toBeNull();
    expect(parseTime('20000000000ya')).toBeNull();
    expect(parseTime('5000ya')).toBeNull(); // inside recorded history: use a calendar year
    expect(parseTime('abc')).toBeNull();
    expect(parseTime('6.5')).toBeNull();
  });

  it('round-trips through serializeTime', () => {
    for (const raw of ['632', '-500', '2026', '-5000', '13800000000ya']) {
      const t = parseTime(raw);
      expect(t).not.toBeNull();
      expect(serializeTime(t!)).toBe(raw);
    }
  });
});

describe('url state', () => {
  it('falls back to defaults on bad input', () => {
    expect(parseUrlState(new URLSearchParams('t=0&focus=nope'))).toEqual(DEFAULT_STATE);
  });

  it('restores time and focus', () => {
    const s = parseUrlState(new URLSearchParams('t=-500&focus=islam'));
    expect(s).toEqual({ time: { kind: 'year', year: -500 }, focus: 'islam' });
  });

  it('omits defaults and keeps unrelated params', () => {
    expect(serializeUrlState(DEFAULT_STATE)).toBe('');
    const out = serializeUrlState(
      { time: { kind: 'year', year: 632 }, focus: 'islam' },
      new URLSearchParams('x=1&focus=all'),
    );
    expect(new URLSearchParams(out).get('x')).toBe('1');
    expect(new URLSearchParams(out).get('t')).toBe('632');
    expect(new URLSearchParams(out).get('focus')).toBe('islam');
  });
});

describe('addYears', () => {
  it('skips year 0', () => {
    expect(addYears(-1, 1)).toBe(1);
    expect(addYears(1, -1)).toBe(-1);
    expect(addYears(-5, 10)).toBe(6);
  });

  it('clamps to the recorded range', () => {
    expect(addYears(2020, 100)).toBe(2026);
    expect(addYears(-4990, -100)).toBe(-5000);
  });
});
