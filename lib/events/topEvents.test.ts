import { describe, expect, it } from 'vitest';
import eventsJson from '@/data/events.json';
import type { AtlasEvent } from '@/lib/data/schema';
import {
  boundToTime,
  eventStart,
  nearestEvent,
  topEvents,
  topWindow,
  topWindowHalf,
  windowFraction,
} from './topEvents';

const events = eventsJson as unknown as AtlasEvent[];
const year = (y: number) => ({ kind: 'year' as const, year: y });

describe('top events window', () => {
  it('sizes the window by era: ±200 prehistory, ±50 antiquity, ±10 medieval/modern, 10% deep time', () => {
    expect(topWindowHalf(year(-4000))).toBe(200);
    expect(topWindowHalf(year(-1000))).toBe(50);
    expect(topWindowHalf(year(117))).toBe(50);
    expect(topWindowHalf(year(632))).toBe(10);
    expect(topWindowHalf(year(1900))).toBe(10);
    expect(topWindowHalf({ kind: 'ago', yearsAgo: 66e6 })).toBe(6.6e6);
  });

  it('bounds come back as calendar years without a year 0', () => {
    const [older, younger] = topWindow(year(20));
    expect(boundToTime(older)).toEqual(year(-31)); // 20 − 50 crosses year 0: 31 BCE
    expect(boundToTime(younger)).toEqual(year(70));
    expect(boundToTime(topWindow(year(2020))[1])).toEqual(year(2026));
  });

  it('117 CE: Trajan’s events, time-ordered, at most six', () => {
    const list = topEvents(events, year(117));
    expect(list.map((e) => e.id)).toEqual([
      'trajans-parthian-campaign',
      'death-of-trajan',
      'kitos-war',
    ]);
    expect(nearestEvent(list, year(117))?.id).toBe('death-of-trajan'); // nearest, then most important
  });

  it('640 CE, Islamic focus: the six most important, oldest first; the moment’s nearest highlighted', () => {
    const list = topEvents(events, year(640), { focus: 'islam' });
    expect(list).toHaveLength(6);
    expect(list.every((e) => e.tags.includes('islam'))).toBe(true);
    for (let i = 1; i < list.length; i++) expect(eventStart(list[i - 1]!).kind).toBe('year');
    const near = nearestEvent(list, year(640))!;
    expect(['muslim-conquest-of-persia', 'arab-conquest-of-egypt']).toContain(near.id);
  });

  it('Islamic focus fills the window with other events where Islamic history has fewer than six', () => {
    expect(topEvents(events, year(117), { focus: 'islam' }).map((e) => e.id)).toEqual(
      topEvents(events, year(117)).map((e) => e.id),
    );
  });

  it('deep-time events only in deep time', () => {
    expect(topEvents(events, year(-4900)).some((e) => e.tags.includes('deep-time'))).toBe(false);
    expect(topEvents(events, { kind: 'ago', yearsAgo: 66e6 }).map((e) => e.id)).toContain('k-pg');
  });

  it('the moment sits in the window from 0 (oldest) to 1 (present side)', () => {
    expect(windowFraction([100, 0], 50)).toBe(0.5);
    expect(windowFraction([100, 0], 200)).toBe(0);
    expect(windowFraction([100, 100], 100)).toBe(0.5);
  });
});
