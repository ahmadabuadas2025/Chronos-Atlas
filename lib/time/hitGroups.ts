/**
 * Touch targets on the timeline lanes (WCAG 2.2 2.5.8, phase 14): every button is at least
 * `min` px wide. Per row, in order: a narrow item first grows into the free space beside it
 * (towards the end, then the start); where there is not enough room it merges with its
 * nearest neighbour into a group, and the group (zoom in to separate) grows the same way.
 * Pure; the lanes give hit spans in px from the inline start of the track.
 */
export const MIN_HIT = 24;

export interface HitItem {
  row: number;
  /** Hit span (px). */
  x0: number;
  x1: number;
}

export interface HitUnit<T> {
  row: number;
  x0: number;
  x1: number;
  items: T[];
}

export function hitGroups<T extends HitItem>(
  items: readonly T[],
  width: number,
  min = MIN_HIT,
): HitUnit<T>[] {
  const rows = new Map<number, T[]>();
  for (const it of items) rows.set(it.row, [...(rows.get(it.row) ?? []), it]);
  const out: HitUnit<T>[] = [];
  for (const [row, list] of rows) {
    const units: HitUnit<T>[] = [...list]
      .sort((a, b) => a.x0 - b.x0 || a.x1 - b.x1)
      .map((it) => ({ row, x0: it.x0, x1: Math.max(it.x1, it.x0), items: [it] }));
    // Overlapping neighbours: the earlier one ends where the next begins (a label running
    // into the next mark would otherwise cover it); if that leaves it narrow, it merges below.
    for (let k = 0; k + 1 < units.length; k++)
      if (units[k]!.x1 > units[k + 1]!.x0) units[k]!.x1 = Math.max(units[k]!.x0, units[k + 1]!.x0);
    let i = 0;
    while (i < units.length) {
      const u = units[i]!;
      if (u.x1 - u.x0 >= min) {
        i++;
        continue;
      }
      const left = i > 0 ? units[i - 1]!.x1 : 0;
      const right = i + 1 < units.length ? units[i + 1]!.x0 : width;
      const need = min - (u.x1 - u.x0);
      const growEnd = Math.max(0, Math.min(need, right - u.x1));
      const growStart = Math.max(0, Math.min(need - growEnd, u.x0 - left));
      if (growEnd + growStart >= need - 1e-9) {
        u.x1 += growEnd;
        u.x0 -= growStart;
        i++;
        continue;
      }
      if (units.length === 1) {
        // Alone on a track narrower than the minimum: as wide as the track allows.
        u.x0 = Math.min(u.x0, Math.max(0, width - min));
        u.x1 = Math.max(u.x1, Math.min(width, u.x0 + min));
        i++;
        continue;
      }
      // Merge with the nearer neighbour (the following one on a tie), then look again.
      const prev = i > 0 ? units[i - 1]! : null;
      const next = i + 1 < units.length ? units[i + 1]! : null;
      const usePrev = prev && (!next || u.x0 - prev.x1 < next.x0 - u.x1);
      const j = usePrev ? i - 1 : i;
      const a = units[j]!;
      const b = units[j + 1]!;
      units.splice(j, 2, {
        row,
        x0: Math.min(a.x0, b.x0),
        x1: Math.max(a.x1, b.x1),
        items: [...a.items, ...b.items],
      });
      i = Math.max(0, j - 1);
    }
    out.push(...units);
  }
  return out;
}
