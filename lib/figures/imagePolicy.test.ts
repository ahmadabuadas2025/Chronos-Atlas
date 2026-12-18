import { describe, expect, it } from 'vitest';
import { honorificFor } from './honorific';
import { imageForFigure } from './imagePolicy';

describe('imageForFigure', () => {
  it('never returns an image for a prophet or a companion', () => {
    expect(imageForFigure({ kind: 'prophet', image: { url: 'x.jpg' } })).toBeNull();
    expect(
      imageForFigure({ kind: 'ruler', is_companion: true, image: { url: 'x.jpg' } }),
    ).toBeNull();
  });

  it('passes images through for other figures', () => {
    expect(imageForFigure({ kind: 'ruler', image: { url: 'x.jpg' } })).toEqual({ url: 'x.jpg' });
    expect(imageForFigure({ kind: 'scholar' })).toBeNull();
  });
});

describe('honorificFor (one rule: prophets only)', () => {
  it.each([
    [{ id: 'muhammad', kind: 'prophet' }, 'pbuh'],
    [{ id: 'musa', kind: 'prophet' }, 'as'],
    [{ id: 'abu-bakr', kind: 'ruler' }, null],
    [{ id: 'aisha', kind: 'scholar' }, null],
    [{ id: 'heraclius', kind: 'ruler' }, null],
  ])('%o → %s', (f, want) => expect(honorificFor(f)).toBe(want));
});
