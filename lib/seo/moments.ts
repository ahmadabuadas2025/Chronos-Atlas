import type { AtlasEvent } from '@/lib/data/schema';
import type { TimePoint } from '@/lib/time/types';

/**
 * Key moments for the sitemap: the start of every published event of importance >= 4 (the
 * Top events ranking), one per distinct moment, oldest first. Taken from the data, never a
 * hand-written list; hidden records (religious drafts) are never in the published bundle.
 */
export function keyMoments(events: readonly AtlasEvent[], minImportance = 4): TimePoint[] {
  const seen = new Set<string>();
  const out: TimePoint[] = [];
  for (const e of events) {
    if ((e.importance ?? 0) < minImportance) continue;
    const at = e.when.kind === 'point' ? e.when.at : e.when.start;
    const t: TimePoint =
      'ago' in at ? { kind: 'ago', yearsAgo: at.ago } : { kind: 'year', year: at.year };
    const key = t.kind === 'ago' ? `a${t.yearsAgo}` : `y${t.year}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  const order = (t: TimePoint) => (t.kind === 'ago' ? -t.yearsAgo : t.year);
  return out.sort((a, b) => order(a) - order(b));
}
