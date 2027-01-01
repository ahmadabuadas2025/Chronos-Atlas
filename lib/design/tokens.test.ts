import { describe, expect, it } from 'vitest';
import { contrastRatio, wcagLevel } from './contrast';
import { CONTINENT_COLORS, EVENT_TOPIC_COLORS, colors, contrastPairs, contrastTarget } from './tokens';

describe('contrastRatio', () => {
  it('matches WCAG reference values', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  });

  it('rates levels', () => {
    expect(wcagLevel(7.1)).toBe('AAA');
    expect(wcagLevel(4.5)).toBe('AA');
    expect(wcagLevel(3.2)).toBe('AA-large');
    expect(wcagLevel(2)).toBe('fail');
  });
});

describe('design token pairings', () => {
  for (const p of contrastPairs) {
    it(`${p.fg} on ${p.bg} (${p.use})`, () => {
      expect(contrastRatio(colors[p.fg], colors[p.bg])).toBeGreaterThanOrEqual(
        contrastTarget[p.use],
      );
    });
  }
});

describe('continent colours (civilizations overview lane)', () => {
  it('reach 3:1 against the dark panel, obsidian and parchment', () => {
    for (const [k, c] of Object.entries(CONTINENT_COLORS))
      for (const bg of [colors.panel, colors.obsidian, colors.parchment])
        expect(contrastRatio(c, bg), `${k} on ${bg}`).toBeGreaterThanOrEqual(3);
  });
});

describe('event topic colours (Events lane, events panel)', () => {
  it('reach 3:1 against the dark panel, obsidian and parchment', () => {
    for (const [k, c] of Object.entries(EVENT_TOPIC_COLORS))
      for (const bg of [colors.panel, colors.obsidian, colors.parchment])
        expect(contrastRatio(c, bg), `${k} on ${bg}`).toBeGreaterThanOrEqual(3);
  });
});
