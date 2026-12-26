/**
 * Rows of the country view's dynasty band. Overlapping ruling periods (two polities sharing
 * the land, an empire around a local dynasty) sit on parallel rows. Packing is greedy by
 * start year in time, not pixels, so a period keeps its row at every zoom. At most `maxRows`
 * rows: where more periods overlap than that, the last row of that stretch becomes one
 * "+N" group spanning them all.
 *
 * `handover`: a band that starts in the year another ends may share its row (era bands
 * written as handovers: Fatimid 909–1171, Ayyubid 1171–1260). Off for country periods,
 * whose end years are inclusive (one ends in 2501 BCE, the next starts in 2500 BCE).
 */

export interface Span {
  id: string;
  start: number;
  end: number;
}

export type PeriodRowItem<P extends Span> =
  | { kind: 'period'; row: number; start: number; end: number; period: P }
  | { kind: 'more'; row: number; start: number; end: number; periods: P[] };

const overlaps = (a: Span, b: Span) => a.start <= b.end && b.start <= a.end;

export function packPeriods<P extends Span>(
  periods: readonly P[],
  maxRows = 3,
  handover = false,
): PeriodRowItem<P>[] {
  const sorted = [...periods].sort(
    (a, b) => a.start - b.start || b.end - a.end || a.id.localeCompare(b.id),
  );
  const ends: number[] = [];
  const rowOf = new Map<string, number>();
  for (const p of sorted) {
    let r = ends.findIndex((e) => (handover ? e <= p.start : e < p.start));
    if (r < 0) r = ends.push(p.end) - 1;
    else ends[r] = p.end;
    rowOf.set(p.id, r);
  }
  const last = maxRows - 1;
  const deep = sorted.filter((p) => rowOf.get(p.id)! > last);
  const collapsed = new Set(deep.map((p) => p.id));
  for (const p of sorted)
    if (rowOf.get(p.id) === last && deep.some((d) => overlaps(p, d))) collapsed.add(p.id);

  const out: PeriodRowItem<P>[] = sorted
    .filter((p) => !collapsed.has(p.id))
    .map((p) => ({ kind: 'period', row: rowOf.get(p.id)!, start: p.start, end: p.end, period: p }));

  // Chains of overlapping collapsed periods → one group each (a contiguous span, so it never
  // overlaps a period left on the last row).
  let group: P[] = [];
  let end = -Infinity;
  const flush = () => {
    if (group.length)
      out.push({ kind: 'more', row: last, start: group[0]!.start, end, periods: group });
    group = [];
  };
  for (const p of sorted.filter((q) => collapsed.has(q.id))) {
    if (group.length && p.start > end) flush();
    group.push(p);
    end = Math.max(group.length > 1 ? end : -Infinity, p.end);
  }
  flush();
  return out.sort((a, b) => a.row - b.row || a.start - b.start);
}
