import { describe, expect, it } from 'vitest';
import cultures from '@/data/early_cultures.json';
import { earlyCulture } from '@/lib/data/schema';
import { buildMapMeta } from './meta';
import { calendarYearOf, earlyAt, earlyKey } from './early';
import { getDataSource } from '@/lib/data/static';

describe('early cultures on the map', () => {
  it('converts deep time to calendar years without a year 0', () => {
    expect(calendarYearOf({ kind: 'ago', yearsAgo: 7025 })).toBe(-5000);
    expect(calendarYearOf({ kind: 'ago', yearsAgo: 11_625 })).toBe(-9600);
    expect(calendarYearOf({ kind: 'year', year: -3000 })).toBe(-3000);
  });

  it('shows the sites in force, grouped by site, handover years on both sides', async () => {
    const { early } = await buildMapMeta(getDataSource());
    const at = (y: number) => earlyAt(early, y);
    const ids = (y: number) => at(y).flatMap((p) => p.items.map((i) => i.id));
    // Deep time: the Pre-Pottery Neolithic sites.
    expect(ids(-9000)).toEqual(expect.arrayContaining(['gobekli-tepe', 'jericho-tell-es-sultan']));
    // 3500 BCE is the end of Naqada I and the start of Naqada II: one point at Naqada, both named.
    const naqada = at(-3500).find((p) => p.items.some((i) => i.id === 'naqada-1'))!;
    expect(naqada.items.map((i) => i.id)).toEqual(['naqada-1', 'naqada-2']);
    expect(at(-3500).filter((p) => p.site[0] === 'Naqada')).toHaveLength(1);
    // Nothing after the last record ends.
    expect(at(1000)).toEqual([]);
    // The key changes only when the drawn set does.
    expect(earlyKey(at(-3400))).toBe(earlyKey(at(-3350)));
    expect(earlyKey(at(-3400))).not.toBe(earlyKey(at(-3150)));
  });
});

describe('early cultures data', () => {
  const rows = cultures.map((c) => earlyCulture.parse(c));

  it('every record quotes each of its sources (Wikidata only for site positions)', () => {
    for (const r of rows) {
      const quoted = new Set(r.evidence.map((e) => e.source_id));
      for (const s of r.source_ids)
        if (s !== 'wikidata') expect(quoted, `${r.id} ${s}`).toContain(s);
      if (r.source_ids.includes('wikidata')) expect(r.site?.wikidata_qid, r.id).toBeTruthy();
    }
  });

  it('sequences within a region run forward without overlaps (handover years shared)', () => {
    const byRegion = new Map<string, typeof rows>();
    for (const r of rows.filter((x) => x.kind !== 'settlement'))
      byRegion.set(r.region, [...(byRegion.get(r.region) ?? []), r]);
    // Parallel sequences: Maadi (Lower Egypt) beside Naqada (Upper Egypt); Mehrgarh, one
    // site's own sequence (to c. 2500 BCE), beside the Early Harappan phase.
    const parallel = new Set(['maadi', 'mehrgarh']);
    for (const [region, list] of byRegion) {
      const seq = list
        .filter((r) => !parallel.has(r.id))
        .sort((a, b) => a.valid.start - b.valid.start);
      for (let k = 1; k < seq.length; k++)
        expect(
          seq[k]!.valid.start,
          `${region}: ${seq[k - 1]!.id} → ${seq[k]!.id}`,
        ).toBeGreaterThanOrEqual(seq[k - 1]!.valid.end);
    }
  });
});
