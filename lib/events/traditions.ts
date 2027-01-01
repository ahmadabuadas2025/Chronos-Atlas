import type { AtlasEvent } from '@/lib/data/schema';

export type Tradition = 'islamic' | 'western';

/**
 * Which source traditions back an event (its evidence and cited sources): for the events
 * panel's filter and the balance rules (scripts/data/events-balance.ts).
 */
export function eventTraditions(
  sources: readonly { id: string; tradition: Tradition | null }[],
): (e: Pick<AtlasEvent, 'source_ids' | 'evidence'>) => Set<Tradition> {
  const of = new Map(sources.map((s) => [s.id, s.tradition]));
  return (e) => {
    const out = new Set<Tradition>();
    for (const id of [...e.source_ids, ...e.evidence.map((x) => x.source_id)]) {
      const tr = of.get(id);
      if (tr) out.add(tr);
    }
    return out;
  };
}
