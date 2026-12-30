import { describe, expect, it } from 'vitest';
import type { AtlasEvent } from '@/lib/data/schema';
import { mapSummary } from '@/lib/map/summary';
import type { MapMeta } from '@/lib/map/meta';
import { deepSvg } from '@/lib/og/deepSvg';
import { fitFrame, project } from '@/lib/og/mapSvg';
import { keyMoments } from './moments';

const meta: MapMeta = {
  polities: {
    rome: [
      'Eastern Roman Empire',
      'الإمبراطورية الرومانية الشرقية',
      'porphyry',
      [['Constantinople', 'القسطنطينية', 28.97, 41.01, 330, 1453]],
    ],
    rashidun: [
      'Rashidun Caliphate',
      'الخلافة الراشدة',
      'islamicGreen',
      [['Medina', 'المدينة', 39.6, 24.47, 632, 656]],
    ],
    tang: ['Tang dynasty', null, 'lapis', []],
  },
  reigns: [],
  population: [],
  muslim: ['rashidun'],
  places: [],
  early: [],
};
const view = {
  year: 632,
  status: 'ready' as const,
  firstYear: -3400,
  shown: [
    { p: 'tang', a: 5_000_000 },
    { p: 'rome', a: 2_000_000 },
    { p: 'rashidun', a: 1_000_000 },
  ] as never,
};

describe('mapSummary', () => {
  it('names the moment, the count, the largest with capitals, Muslim rule and the selection', () => {
    const s = mapSummary({ view, meta, locale: 'en', islam: true, selected: 'rome' });
    expect(s).toContain('632 CE');
    expect(s).toContain('3 polities');
    expect(s).toContain('Tang dynasty, Eastern Roman Empire (capital Constantinople)');
    expect(s).toContain('Muslim-ruled');
    expect(s).toContain('Rashidun Caliphate');
    expect(s).toContain('Selected: Eastern Roman Empire');
  });
  it('Arabic: Arabic names, English only where there is none, Arabic plural forms', () => {
    const s = mapSummary({ view, meta, locale: 'ar', islam: false });
    expect(s).toContain('القسطنطينية');
    expect(s).toContain('Tang dynasty');
    expect(s).not.toMatch(/[0-9]/);
  });
  it('says nothing about polities while loading or outside recorded history', () => {
    expect(
      mapSummary({ view: { ...view, status: 'loading' }, meta, locale: 'en', islam: false }),
    ).not.toContain('Largest');
    expect(
      mapSummary({ view: { ...view, year: null }, meta, locale: 'en', islam: false }),
    ).toContain('recorded history');
  });
});

describe('OG map frame', () => {
  it('keeps the aspect ratio and contains the bbox', () => {
    const f = fitFrame([25, 22, 37, 32], 640, 630, 0);
    const [w, s, e, n] = f.bbox;
    expect((e - w) / (n - s)).toBeCloseTo(640 / 630, 5);
    expect(w).toBeLessThanOrEqual(25);
    expect(e).toBeGreaterThanOrEqual(37);
    const [x, y] = project(f, 31.2, 30);
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(640);
    expect(y).toBeGreaterThan(0);
    expect(y).toBeLessThan(630);
  });
});

describe('keyMoments', () => {
  const ev = (id: string, importance: number, when: AtlasEvent['when']) =>
    ({ id, importance, when }) as unknown as AtlasEvent;
  it('important events only, one per moment, oldest first, deep time as years ago', () => {
    const m = keyMoments([
      ev('a', 5, { kind: 'point', at: { year: 632 } }),
      ev('b', 4, { kind: 'span', start: { year: 632 }, end: { year: 640 } }),
      ev('c', 2, { kind: 'point', at: { year: 700 } }),
      ev('d', 4, { kind: 'point', at: { ago: 66_000_000 } }),
      ev('e', 4, { kind: 'point', at: { year: -500 } }),
    ]);
    expect(m).toEqual([
      { kind: 'ago', yearsAgo: 66_000_000 },
      { kind: 'year', year: -500 },
      { kind: 'year', year: 632 },
    ]);
  });
});

describe('OG deep-time panel', () => {
  const svg = (rtl: boolean) =>
    deepSvg({
      width: 640,
      height: 630,
      eras: [{ from: 4.54e9, to: 4.0e9, color: '#9c3d26' }],
      events: [66e6],
      yearsAgo: 66e6,
      rtl,
      colors: {
        panel: '#1a1611',
        line: '#4a3d28',
        dot: '#b5a88c',
        moment: '#f0d48a',
        momentLine: '#c9a24a',
      },
    });
  const momentX = (s: string) => Number(s.match(/<path d="M([\d.]+) /)![1]);
  it('marks the moment on the log scale and mirrors it in Arabic', () => {
    const en = momentX(svg(false));
    const ar = momentX(svg(true));
    // log10: 13.82 Ga = 10.14, 66 Ma = 7.82, 7,025 years = 3.85 -> 37% along 544px (+48).
    expect(en).toBeCloseTo(48 + 0.369 * 544, -1);
    expect(en + ar).toBeCloseTo(640, 0);
  });
});
