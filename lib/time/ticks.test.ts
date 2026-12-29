import { describe, expect, it } from 'vitest';
import { deepTickLabel, EDGE_PAD, ticksForView, yearTickLabel } from './ticks';
import { ZONE_VIEWS, clampView, revealInView, zoomView } from './view';

// Rough width: 8px per character, like a 13px caption.
const measure = (s: string) => s.length * 8;
const GAP = 14;

function assertNoOverlap(ticks: { x: number; label: string }[], width: number) {
  const boxes = ticks.map((t) => ({
    l: t.x - measure(t.label) / 2,
    r: t.x + measure(t.label) / 2,
  }));
  for (const b of boxes) {
    expect(b.l).toBeGreaterThanOrEqual(EDGE_PAD);
    expect(b.r).toBeLessThanOrEqual(width - EDGE_PAD);
  }
  for (let i = 1; i < boxes.length; i++)
    expect(boxes[i]!.l).toBeGreaterThanOrEqual(boxes[i - 1]!.r + GAP - 1e-9);
}

describe('tick labels', () => {
  it('formats short labels in both languages', () => {
    expect(deepTickLabel(66e6, 'en')).toBe('66 Ma');
    expect(deepTickLabel(66e6, 'ar')).toBe('٦٦ مليون');
    expect(deepTickLabel(5e6, 'ar')).toBe('٥ ملايين');
    expect(deepTickLabel(4.5e9, 'en')).toBe('4.5 Ga');
    expect(deepTickLabel(300_000, 'ar')).toBe('٣٠٠ ألف');
    expect(deepTickLabel(10_000, 'ar')).toBe('١٠ آلاف');
    expect(yearTickLabel(1500, 'en')).toBe('1500');
    expect(yearTickLabel(-500, 'ar')).toBe('٥٠٠ ق.م');
  });
});

describe('ticksForView', () => {
  const views = {
    ...ZONE_VIEWS,
    modern: { start: 0.9, end: 0.95 },
    tiny: clampView({ start: 0.7, end: 0.7 }),
  };
  for (const [name, view] of Object.entries(views)) {
    for (const width of [320, 800, 1400]) {
      for (const locale of ['en', 'ar'] as const) {
        it(`never overlaps: ${name}, ${width}px, ${locale}`, () => {
          const ticks = ticksForView(view, width, locale, measure, GAP);
          expect(ticks.length).toBeGreaterThan(0);
          assertNoOverlap(ticks, width);
          for (const t of ticks) expect(t.label).not.toMatch(/^0\b|^٠/);
        });
      }
    }
  }

  it('labels the seam and both zones on the full view', () => {
    const labels = ticksForView(ZONE_VIEWS.all, 1400, 'en', measure).map((t) => t.label);
    expect(labels).toContain('5000 BCE');
    expect(labels.some((l) => l.endsWith('Ga'))).toBe(true);
    expect(labels.some((l) => /^\d+$/.test(l))).toBe(true);
  });
});

describe('zoom lens', () => {
  it('keeps the anchor in place while zooming', () => {
    const v = zoomView(ZONE_VIEWS.all, 4, 0.8);
    expect(v.end - v.start).toBeCloseTo(0.25);
    expect((0.8 - v.start) / (v.end - v.start)).toBeCloseTo(0.8);
  });

  it('clamps to the track and to the minimum span', () => {
    expect(zoomView(ZONE_VIEWS.all, 0.1, 0.5)).toEqual({ start: 0, end: 1 });
    const v = zoomView({ start: 0.99, end: 1 }, 1000, 1);
    expect(v.end).toBeLessThanOrEqual(1);
    expect(v.end - v.start).toBeGreaterThanOrEqual(0.002 - 1e-12);
  });

  it('pans just enough to reveal a position', () => {
    const v = revealInView({ start: 0.3, end: 0.4 }, 0.5);
    expect(v.end).toBeGreaterThan(0.5);
    expect(v.end - v.start).toBeCloseTo(0.1);
    expect(revealInView({ start: 0.3, end: 0.4 }, 0.35)).toEqual({ start: 0.3, end: 0.4 });
  });
});
