// @ts-check
/**
 * Muslim-ruled polities (Islamic focus on the map) → data/muslim_rule.json.
 *
 * A polity counts when its Wikidata item says so:
 *   - every official religion (P3075) is Islam (Q432) or a branch of it (P279*), or
 *   - (no P3075) every value of religion or worldview (P140) is Islam or a branch of it. A P140 that also
 *     lists other religions describes the population (Qing China, the Crown of Aragon), not
 *     the rulers, so it does not count.
 * or when it matches a dynasty in Bosworth, The New Islamic Dynasties (1996), cited by entry
 * number and page (scripts/data/bosworth.mjs; owner's decision). Each record lists every basis.
 * The whole polity is marked (no dates); a dynasty that converted part-way (the Ilkhanate) is
 * marked for all of its span, with certainty medium. Polities with neither are not marked:
 * they are listed in docs/data-gaps.md for a sourced human decision, never guessed.
 *
 * Run: node scripts/data/fetch-muslim-rule.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './cliopatria.mjs';
import { MATCHES, locator, matchErrors } from './bosworth.mjs';

const UA = {
  'User-Agent': 'chronos-atlas-data-script/0.1',
  Accept: 'application/sparql-results+json',
  'Content-Type': 'application/x-www-form-urlencoded',
};

async function main() {
  const polities = JSON.parse(readFileSync(join(ROOT, 'data', 'polities.json'), 'utf8'));
  const bad = matchErrors(polities);
  if (bad.length) throw new Error(['Bosworth matches:', ...bad].join(String.fromCharCode(10)));
  const qids = [...new Set(polities.map((/** @type {any} */ p) => p.wikidata_qid).filter(Boolean))];
  /** @type {Map<string, { official: { qid: string; islam: boolean }[]; religion: { qid: string; islam: boolean }[] }>} */
  const claims = new Map();
  for (let i = 0; i < qids.length; i += 250) {
    const values = qids
      .slice(i, i + 250)
      .map((q) => `wd:${q}`)
      .join(' ');
    const query = `SELECT ?item ?prop ?rel ?islam WHERE {
      VALUES ?item { ${values} } VALUES ?prop { wdt:P3075 wdt:P140 }
      ?item ?prop ?rel .
      BIND(EXISTS { ?rel wdt:P279* wd:Q432 } AS ?islam)
    }`;
    const res = await fetch('https://query.wikidata.org/sparql', {
      method: 'POST',
      headers: UA,
      body: 'query=' + encodeURIComponent(query),
    });
    if (!res.ok) throw new Error(`Wikidata: ${res.status}`);
    for (const b of (await res.json()).results.bindings) {
      const q = b.item.value.split('/').pop();
      const c = claims.get(q) ?? { official: [], religion: [] };
      const rel = b.rel.value.split('/').pop();
      const islam = b.islam.value === 'true';
      if (b.prop.value.endsWith('P3075')) c.official.push({ qid: rel, islam });
      else c.religion.push({ qid: rel, islam });
      claims.set(q, c);
    }
  }

  const path = join(ROOT, 'data', 'muslim_rule.json');
  /** @type {any[]} */
  let prev = [];
  try {
    prev = JSON.parse(readFileSync(path, 'utf8'));
  } catch {}
  const old = new Map(prev.map((r) => [r.id, r]));
  const today = new Date().toISOString().slice(0, 10);
  const out = [];
  for (const p of polities) {
    const c = p.wikidata_qid ? claims.get(p.wikidata_qid) : undefined;
    /** @type {any[]} */
    const basis = [];
    // Every value must be Islamic, for P3075 as for P140: an official religion listed beside
    // others is a state's recognition of Islam (Austria-Hungary 1912, Israel), not Muslim rule.
    if (c?.official.length && c.official.every((r) => r.islam))
      basis.push({
        kind: 'wikidata',
        property: 'P3075',
        values: [...new Set(c.official.map((r) => r.qid))].sort(),
      });
    else if (c && !c.official.length && c.religion.length && c.religion.every((r) => r.islam))
      basis.push({
        kind: 'wikidata',
        property: 'P140',
        values: [...new Set(c.religion.map((r) => r.qid))].sort(),
      });
    const m = MATCHES[p.id];
    if (m)
      basis.push({
        kind: 'source',
        source_id: 'bosworth-1996',
        locator: locator(m),
        note: m.partial ?? null,
      });
    if (!basis.length) continue;
    const high = basis.some(
      (b) => (b.kind === 'wikidata' && b.property === 'P3075') || (b.kind === 'source' && !b.note),
    );
    const rec = {
      id: p.id,
      polity_id: p.id,
      wikidata_qid: p.wikidata_qid ?? null,
      basis,
      created_by: 'agent',
      agent_model: 'claude-opus-5-5',
      verified_by: null,
      review_status: 'draft',
      updated_at: today,
      certainty: high ? 'high' : 'medium',
      source_ids: [
        ...(basis.some((b) => b.kind === 'wikidata') ? ['wikidata'] : []),
        ...(m ? ['bosworth-1996'] : []),
      ],
    };
    const o = old.get(p.id);
    const same =
      o && JSON.stringify({ ...o, updated_at: 0 }) === JSON.stringify({ ...rec, updated_at: 0 });
    out.push(same ? o : rec);
  }
  writeFileSync(path, JSON.stringify(out, null, 2) + '\n');
  console.log(`muslim rule: ${out.length} polities`);
}

await main();
