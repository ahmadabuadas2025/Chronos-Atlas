import { describe, expect, it } from 'vitest';
import { imageForFigure } from './imagePolicy';

describe('imageForFigure', () => {
  it('never returns an image for a prophet', () => {
    expect(imageForFigure({ kind: 'prophet', image: { url: 'x.jpg' } })).toBeNull();
  });

  it('passes images through for other figures', () => {
    expect(imageForFigure({ kind: 'caliph', image: { url: 'x.jpg' } })).toEqual({ url: 'x.jpg' });
    expect(imageForFigure({ kind: 'scholar' })).toBeNull();
  });
});
