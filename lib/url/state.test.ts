import { describe, expect, it } from 'vitest';
import { addYears } from '@/lib/time/types';
import {
  DEFAULT_STATE,
  parseTime,
  parseUrlState,
  serializeTime,
  serializeUrlState,
  toSearchParams,
} from './state';

describe('parseTime: calendar years', () => {
  it('parses CE and BCE', () => {
    expect(parseTime('632')).toEqual({ kind: 'year', year: 632 });
    expect(parseTime('-500')).toEqual({ kind: 'year', year: -500 });
    expect(parseTime('2026')).toEqual({ kind: 'year', year: 2026 });
    expect(parseTime('-5000')).toEqual({ kind: 'year', year: -5000 });
  });

  it('has no year 0', () => {
    expect(parseTime('0')).toBeNull();
    expect(parseTime('-0')).toBeNull();
    expect(parseTime('00')).toBeNull();
  });

  it('rejects out-of-range and malformed years', () => {
    for (const bad of ['2027', '-5001', '6.5', '1e3', '+632', '632CE', 'abc', '', ' ']) {
      expect(parseTime(bad), bad).toBeNull();
    }
  });
});

describe('parseTime: deep time', () => {
  it('parses Ga, Ma and ka', () => {
    expect(parseTime('-13.8Ga')).toEqual({ kind: 'ago', yearsAgo: 13_800_000_000 });
    expect(parseTime('-66Ma')).toEqual({ kind: 'ago', yearsAgo: 66_000_000 });
    expect(parseTime('-300ka')).toEqual({ kind: 'ago', yearsAgo: 300_000 });
    expect(parseTime('-4.54Ga')).toEqual({ kind: 'ago', yearsAgo: 4_540_000_000 });
    expect(parseTime('-12ka')).toEqual({ kind: 'ago', yearsAgo: 12_000 });
  });

  it('rejects malformed or out-of-range deep time', () => {
    for (const bad of [
      '66Ma', // missing minus: deep time is always in the past
      '-66MA',
      '-66 Ma',
      '-66My',
      '-.5Ma',
      '-01Ma',
      '-0Ma',
      '-14Ga', // older than the universe
      '-7ka', // 7,000 years ago is recorded history: use a calendar year
      '-66Ma-',
    ]) {
      expect(parseTime(bad), bad).toBeNull();
    }
  });
});

describe('serializeTime round-trips', () => {
  const cases = [
    '632',
    '-500',
    '2026',
    '-5000',
    '1',
    '-1',
    '-13.8Ga',
    '-4.54Ga',
    '-3.7Ga',
    '-538Ma',
    '-66Ma',
    '-2.8Ma',
    '-300ka',
    '-70ka',
    '-12ka',
    '-7.026ka',
  ];
  for (const raw of cases) {
    it(raw, () => {
      const t = parseTime(raw);
      expect(t).not.toBeNull();
      expect(serializeTime(t!)).toBe(raw);
    });
  }

  it('round-trips arbitrary integer years-ago values', () => {
    for (const n of [7_026, 123_457, 1_234_567, 987_654_321, 13_799_999_999]) {
      const t = parseTime(serializeTime({ kind: 'ago', yearsAgo: n }));
      expect(t).toEqual({ kind: 'ago', yearsAgo: n });
    }
  });

  it('picks the largest unit', () => {
    expect(serializeTime({ kind: 'ago', yearsAgo: 2_800_000 })).toBe('-2.8Ma');
    expect(serializeTime({ kind: 'ago', yearsAgo: 999_000 })).toBe('-999ka');
    expect(serializeTime({ kind: 'ago', yearsAgo: 1_000_000_000 })).toBe('-1Ga');
  });
});

describe('url state', () => {
  it('falls back to defaults on bad input', () => {
    expect(parseUrlState(new URLSearchParams('t=0&focus=nope'))).toEqual(DEFAULT_STATE);
    expect(parseUrlState(new URLSearchParams('t=-66My'))).toEqual(DEFAULT_STATE);
  });

  it('restores time and focus', () => {
    expect(parseUrlState(new URLSearchParams('t=-500&focus=islam'))).toEqual({
      time: { kind: 'year', year: -500 },
      focus: 'islam',
    });
    expect(parseUrlState(new URLSearchParams('t=-66Ma')).time).toEqual({
      kind: 'ago',
      yearsAgo: 66_000_000,
    });
  });

  it('restores and writes the selected polity (p), ignoring invalid ids', () => {
    expect(parseUrlState(new URLSearchParams('t=117&p=roman-empire')).polity).toBe('roman-empire');
    expect(parseUrlState(new URLSearchParams('p=Roman%20Empire')).polity).toBeUndefined();
    const qs = serializeUrlState({
      time: { kind: 'year', year: 117 },
      focus: 'all',
      polity: 'han-dynasty',
    });
    expect(new URLSearchParams(qs).get('p')).toBe('han-dynasty');
    expect(
      serializeUrlState(
        { time: { kind: 'year', year: 117 }, focus: 'all' },
        new URLSearchParams('p=x'),
      ),
    ).toBe('t=117');
  });

  it('omits defaults and keeps unrelated params', () => {
    expect(serializeUrlState(DEFAULT_STATE)).toBe('');
    const out = new URLSearchParams(
      serializeUrlState(
        { time: { kind: 'year', year: 632 }, focus: 'islam' },
        new URLSearchParams('x=1&focus=all'),
      ),
    );
    expect(out.get('x')).toBe('1');
    expect(out.get('t')).toBe('632');
    expect(out.get('focus')).toBe('islam');
  });

  it('converts a Next.js searchParams record', () => {
    const p = toSearchParams({ t: ['632', '700'], focus: 'islam', empty: undefined });
    expect(p.get('t')).toBe('632');
    expect(p.get('focus')).toBe('islam');
    expect(p.has('empty')).toBe(false);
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
