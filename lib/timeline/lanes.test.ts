import { describe, expect, it } from 'vitest';
import {
  civilizationsHeight,
  civRowsCookieValue,
  closedCivRowsFrom,
  type CivRowId,
  COLLAPSED_ROW,
  DEFAULT_OPEN_LANES,
  lanesCookieValue,
  openLanesFrom,
  timelineRows,
  type LaneId,
} from './lanes';

describe('timeline lanes', () => {
  it('defaults to Eras, Civilizations, Events and Prophets open', () => {
    expect(openLanesFrom(undefined)).toEqual(['eras', 'civilizations', 'events', 'prophets']);
    expect(openLanesFrom(null)).toEqual([...DEFAULT_OPEN_LANES]);
    expect(openLanesFrom('junk')).toEqual([...DEFAULT_OPEN_LANES]);
  });

  it('round-trips through the cookie, in canonical order', () => {
    const open: LaneId[] = ['rulers', 'eras'];
    expect(lanesCookieValue(open)).toBe('v2:eras,rulers');
    expect(openLanesFrom(lanesCookieValue(open))).toEqual(['eras', 'rulers']);
    expect(lanesCookieValue([])).toBe('v2:none');
    expect(openLanesFrom('v2:none')).toEqual([]);
    expect(openLanesFrom('v2:eras%2Cmarkers,bogus')).toEqual(['eras', 'markers']);
    // A cookie from before the Events lane keeps its choices and opens the new lane.
    expect(openLanesFrom('eras,rulers')).toEqual(['eras', 'events', 'rulers']);
    expect(openLanesFrom('none')).toEqual(['events']);
  });

  it('collapsed lanes keep a 24 px row; extra lanes follow in order', () => {
    const rows = timelineRows(new Set<LaneId>(['eras']), {
      country: true,
      islam: true,
      scenes: true,
    }).split(' ');
    expect(rows).toEqual([
      '3rem',
      '2rem',
      COLLAPSED_ROW,
      COLLAPSED_ROW,
      COLLAPSED_ROW,
      COLLAPSED_ROW,
      COLLAPSED_ROW,
      '4.5rem',
      '6rem',
      '2.25rem',
    ]);
    expect(COLLAPSED_ROW).toBe('1.75rem');
    const all = timelineRows(
      new Set<LaneId>(['eras', 'civilizations', 'events', 'markers', 'prophets', 'rulers']),
      {
        country: false,
        islam: false,
        scenes: false,
      },
    );
    expect(all).toBe(
      '3rem 2rem calc(1.75rem + 3rem + 3rem + 3rem + 3rem + 3rem + 3rem) 4.5rem 2.75rem 4.5rem 4.5rem',
    );
  });

  it('continent rows: two band rows open, the thin row closed; the cookie lists the closed ones', () => {
    expect(civilizationsHeight(new Set<CivRowId>(['oceania', 'africa']))).toBe(
      'calc(1.75rem + 3rem + 3rem + 1.75rem + 3rem + 3rem + 1.75rem)',
    );
    expect(closedCivRowsFrom(undefined)).toEqual([]);
    expect(closedCivRowsFrom('oceania,asia,bogus')).toEqual(['asia', 'oceania']);
    expect(civRowsCookieValue([])).toBe('none');
    expect(closedCivRowsFrom('none')).toEqual([]);
    expect(civRowsCookieValue(['oceania', 'asia'])).toBe('asia,oceania');
  });
});
