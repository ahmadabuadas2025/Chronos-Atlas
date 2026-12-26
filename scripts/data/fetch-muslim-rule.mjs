// @ts-check
/**
 * Muslim-ruled polities (Islamic focus on the map) → data/muslim_rule.json.
 *
 * A polity counts when its Wikidata item says so:
 *   - official religion (P3075) is Islam (Q432) or a branch of it (P279*), or
 *   - every value of religion or worldview (P140) is Islam or a branch of it. A P140 that also
 *     lists other religions describes the population (Qing China, the Crown of Aragon), not
 *     the rulers, so it does not count.
 * The whole polity is marked (Wikidata gives no dates here); a dynasty that converted part-way
 * (the Ilkhanate) is marked for all of its span. Polities without such a claim are not marked:
 * they are listed in docs/data-gaps.md for a sourced human decision, never guessed.
 *
 * Run: node scripts/data/fetch-muslim-rule.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './cliopatria.mjs';

const UA = {
  'User-Agent': 'chronos-atlas-data-script/0.1',
  Accept: 'application/sparql-results+json',
  'Content-Type': 'application/x-www-form-urlencoded',
};

async function main() {
  const polities = JSON.parse(readFileSync(join(ROOT, 'data', 'polities.json'), 'utf8'));
  const qids = [...new Set(polities.map((/** @type {any} */ p) => p.wikidata_qid).filter(Boolean))];
  /** @type {Map<string, { official: string[]; religion: { qid: string; islam: boolean }[] }>} */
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
      if (b.prop.value.endsWith('P3075')) {
        if (islam) c.official.push(rel);
      } else c.religion.push({ qid: rel, islam });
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
    if (!c) continue;
    let basis = null;
    if (c.official.length) basis = { property: 'P3075', values: [...new Set(c.official)].sort() };
    else if (c.religion.length && c.religion.every((r) => r.islam))
      basis = { property: 'P140', values: [...new Set(c.religion.map((r) => r.qid))].sort() };
    if (!basis) continue;
    const rec = {
      id: p.id,
      polity_id: p.id,
      wikidata_qid: p.wikidata_qid,
      basis,
      created_by: 'agent',
      agent_model: 'claude-opus-5-5',
      verified_by: null,
      review_status: 'draft',
      updated_at: today,
      certainty: basis.property === 'P3075' ? 'high' : 'medium',
      source_ids: ['wikidata'],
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
