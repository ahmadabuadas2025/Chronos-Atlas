import { describe, expect, it } from 'vitest';
import { lifeRangeText } from './lifeRange';

const words = { circa: (d: string) => `c. ${d}`, unknown: '?' };

describe('life ranges', () => {
  it('Muhammad: c. 570–632 CE (birth approximate, death attested)', () => {
    expect(lifeRangeText({ year: 570, latest: 571 }, { year: 632 }, 'en', words)).toBe(
      'c. 570–632 CE',
    );
  });
  it('writes the era once, keeps both when they differ, marks unknown ends', () => {
    expect(lifeRangeText({ year: 53 }, { year: 117 }, 'en', words)).toBe('53–117 CE');
    expect(lifeRangeText({ year: -63 }, { year: 14 }, 'en', words)).toBe('63 BCE–14 CE');
    expect(lifeRangeText(null, { year: 619 }, 'en', words)).toBe('?–619 CE');
  });
});
