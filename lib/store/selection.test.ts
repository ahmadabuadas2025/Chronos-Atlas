import { describe, expect, it } from 'vitest';
import { createAtlasStore } from './atlas';

const store = () => createAtlasStore({ time: { kind: 'year', year: 632 }, focus: 'all' });

describe('one selection', () => {
  it('the last click replaces it: prophet → polity → city → event', () => {
    const s = store();
    s.getState().openFigure('ibrahim', { prophet: true, polity: null, from: 'lane' });
    expect(s.getState().selected).toMatchObject({ kind: 'prophet', id: 'ibrahim' });
    s.getState().select('polity', 'byzantine-empire', { from: 'map' });
    expect(s.getState().selected).toMatchObject({ kind: 'polity', id: 'byzantine-empire' });
    expect(s.getState().polity).toBe('byzantine-empire');
    s.getState().select('city', 'mecca', { from: 'map' });
    expect(s.getState().polity).toBeNull();
    s.getState().openEvent('hijra', { from: 'top' });
    expect(s.getState().selectedEvent).toBe('hijra');
    expect(s.getState().history.map((h) => h.id)).toEqual(['ibrahim', 'byzantine-empire', 'mecca']);
  });

  it('Back walks the stack and restores the polity outlined then', () => {
    const s = store();
    s.getState().select('polity', 'umayyad-caliphate');
    s.getState().openFigure('muawiya', { from: 'panel', polity: 'umayyad-caliphate' });
    s.getState().openEvent('battle-of-siffin');
    s.getState().back();
    expect(s.getState().selected).toMatchObject({ kind: 'figure', id: 'muawiya' });
    expect(s.getState().selectedEvent).toBeNull();
    expect(s.getState().polity).toBe('umayyad-caliphate');
    s.getState().back();
    expect(s.getState().selected).toMatchObject({ kind: 'polity', id: 'umayyad-caliphate' });
    s.getState().back();
    expect(s.getState().selected).toBeNull();
    expect(s.getState().polity).toBeNull();
  });

  it('empty map clears the selection (Back returns to it); every change bumps selSeq', () => {
    const s = store();
    s.getState().openFigure('nuh', { prophet: true });
    const seq = s.getState().selSeq;
    s.getState().clearSelection();
    expect(s.getState().selected).toBeNull();
    expect(s.getState().selSeq).toBe(seq + 1);
    s.getState().back();
    expect(s.getState().selected).toMatchObject({ kind: 'prophet', id: 'nuh' });
  });

  it('the same item twice is one history step; setPolity(null) leaves a person selected', () => {
    const s = store();
    s.getState().select('polity', 'a');
    s.getState().select('polity', 'a');
    expect(s.getState().history).toEqual([]);
    s.getState().openFigure('x', { polity: 'a' });
    s.getState().setPolity(null);
    expect(s.getState().selected).toMatchObject({ kind: 'figure', id: 'x' });
  });

  it('a URL polity starts selected; browser Back to no polity clears it', () => {
    const s = createAtlasStore({ time: { kind: 'year', year: 117 }, focus: 'all', polity: 'rome' });
    expect(s.getState().selected).toMatchObject({ kind: 'polity', id: 'rome' });
    s.getState().hydrate({ time: { kind: 'year', year: 117 }, focus: 'all' });
    expect(s.getState().selected).toBeNull();
  });
});
