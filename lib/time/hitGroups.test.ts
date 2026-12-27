import { describe, expect, it } from 'vitest';
import { hitGroups, MIN_HIT } from './hitGroups';

const it_ = (id: string, x0: number, x1: number, row = 0) => ({ id, row, x0, x1 });
const ids = (u: { items: { id: string }[] }) => u.items.map((x) => x.id).join(' ');

describe('hitGroups', () => {
  it('leaves wide items alone and grows a narrow one into free space', () => {
    const u = hitGroups([it_('a', 0, 100), it_('b', 200, 212)], 400);
    expect(u.map(ids)).toEqual(['a', 'b']);
    expect(u[1]).toMatchObject({ x0: 200, x1: 224 });
  });
  it('grows towards the start when the end is blocked', () => {
    const u = hitGroups([it_('a', 100, 112), it_('b', 115, 200)], 400);
    expect(u[0]).toMatchObject({ x0: 91, x1: 115 });
  });
  it('merges narrow neighbours with no room into a group of at least the minimum', () => {
    const u = hitGroups(
      [it_('a', 100, 112), it_('b', 112, 124), it_('c', 124, 136), it_('d', 136, 300)],
      400,
      40,
    );
    // 'a' grows towards the start; b and c have no room and merge.
    for (const g of u) expect(g.x1 - g.x0).toBeGreaterThanOrEqual(40 - 1e-9);
    expect(u.flatMap((g) => g.items.map((x) => x.id)).sort()).toEqual(['a', 'b', 'c', 'd']);
    expect(u.some((g) => g.items.length > 1)).toBe(true);
  });
  it('rows are independent and no two units on a row overlap', () => {
    const items = Array.from({ length: 30 }, (_, k) =>
      it_(`r${k % 3}-${k}`, k * 9, k * 9 + 12, k % 3),
    );
    const u = hitGroups(items, 300);
    for (const g of u) expect(g.x1 - g.x0).toBeGreaterThanOrEqual(MIN_HIT - 1e-9);
    for (const a of u)
      for (const b of u)
        if (a !== b && a.row === b.row)
          expect(a.x1 <= b.x0 + 1e-9 || b.x1 <= a.x0 + 1e-9).toBe(true);
    expect(u.reduce((n, g) => n + g.items.length, 0)).toBe(30);
  });
  it('overlapping items never cover each other', () => {
    const u = hitGroups([it_('a', 0, 120), it_('b', 100, 200), it_('c', 190, 194)], 400);
    for (const a of u)
      for (const b of u) if (a !== b) expect(a.x1 <= b.x0 + 1e-9 || b.x1 <= a.x0 + 1e-9).toBe(true);
    for (const g of u) expect(g.x1 - g.x0).toBeGreaterThanOrEqual(MIN_HIT - 1e-9);
  });
});
