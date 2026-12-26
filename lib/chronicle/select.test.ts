import { describe, expect, it } from 'vitest';
import documents from '@/data/documents.json';
import events from '@/data/events.json';
import figures from '@/data/figures.json';
import images from '@/data/images.json';
import type { AtlasImage, Figure } from '@/lib/data/schema';
import {
  lifeRange,
  reigningAt,
  selectChronicle,
  selectionKey,
  windowHalf,
  yearsAgoOf,
  type ChronicleBundle,
} from './select';

const bundle = { events, figures, documents, images, sources: [] } as unknown as ChronicleBundle;
const year = (y: number) => ({ kind: 'year' as const, year: y });

describe('Chronicle selection', () => {
  it('counts years ago without a year 0', () => {
    expect(yearsAgoOf(year(1))).toBe(2025);
    expect(yearsAgoOf(year(-1))).toBe(2026);
    expect(yearsAgoOf({ kind: 'ago', yearsAgo: 66e6 })).toBe(66e6);
  });

  it('scales the window to the timeline step (10 steps), and to 10% in deep time', () => {
    expect(windowHalf(year(117))).toBe(100);
    expect(windowHalf(year(2000))).toBe(10);
    expect(windowHalf({ kind: 'ago', yearsAgo: 66e6 })).toBe(6.6e6);
  });

  it('117 CE: Trajan’s events, Trajan reigning first, his images', () => {
    const s = selectChronicle(bundle, year(117));
    const ids = s.events.map((e) => e.id);
    expect(ids).toContain('kitos-war');
    expect(ids.every((id) => !id.startsWith('era-'))).toBe(true);
    expect(s.figures[0]?.id).toBe('trajan');
    expect(reigningAt(s.figures[0]!, year(117))).toBe(true);
    expect(s.images.every((i) => i.subject.kind !== 'figure' || i.subject.id !== 'muhammad')).toBe(
      true,
    );
    // Most important first.
    for (let i = 1; i < s.events.length; i++)
      expect(s.events[i - 1]!.importance).toBeGreaterThanOrEqual(s.events[i]!.importance);
  });

  it('Islamic focus ranks Islamic history first and keeps the rest', () => {
    const all = selectChronicle(bundle, year(632));
    const islam = selectChronicle(bundle, year(632), { focus: 'islam' });
    expect(islam.events.length).toBe(all.events.length);
    const flags = islam.events.map((e) => e.tags.includes('islam'));
    expect(flags.some(Boolean)).toBe(true);
    // every Islamic event comes before every other one
    expect(flags.indexOf(false) === -1 || flags.lastIndexOf(true) < flags.indexOf(false)).toBe(
      true,
    );
    expect(islam.figures.length).toBe(all.figures.length);
  });

  it('Prophets focus filters by tag', () => {
    const p = selectChronicle(bundle, year(632), { focus: 'prophets' });
    expect(p.events.every((e) => e.tags.includes('prophets'))).toBe(true);
  });

  it('never pictures prophets or companions, whatever the data says', () => {
    const umar = figures.find((f) => f.id === 'umar') as unknown as Figure;
    const planted: AtlasImage = {
      ...(images[0] as unknown as AtlasImage),
      id: 'img-planted',
      subject: { kind: 'figure', id: 'umar' },
    };
    const b = { ...bundle, images: [...bundle.images, planted] };
    const s = selectChronicle(b, year(640));
    expect(s.figures.map((f) => f.id)).toContain(umar.id);
    expect(s.images.map((i) => i.id)).not.toContain('img-planted');
  });

  it('undated people are left out; unknown birth means at most 100 years before death', () => {
    const f = { ...(figures[0] as unknown as Figure), born: null, died: { year: 500 } };
    expect(lifeRange(f)).toEqual([2026 - 400, 2026 - 500]);
    expect(lifeRange({ ...f, died: null })).toBeNull();
  });

  it('a stable key changes only when the content does', () => {
    const a = selectionKey(selectChronicle(bundle, year(117)));
    expect(selectionKey(selectChronicle(bundle, year(117)))).toBe(a);
    // Trajan dies in 117: the next year's people differ.
    expect(selectionKey(selectChronicle(bundle, year(118)))).not.toBe(a);
  });
});
