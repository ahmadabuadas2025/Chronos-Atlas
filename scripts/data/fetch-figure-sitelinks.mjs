// @ts-check
/**
 * Wikidata sitelink counts for figures (how many Wikipedias and sister projects have an
 * article on the person). Used only to order the Key figures panel ("most widely covered
 * first"); it is not a claim about a person's importance. Wikidata is CC0.
 *
 *   node scripts/data/fetch-figure-sitelinks.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FILE = join(ROOT, 'data', 'figures.json');
const UA = 'chronos-atlas-data-script/0.1 (open-source history atlas)';
const figures = JSON.parse(readFileSync(FILE, 'utf8'));
const ids = figures.map((f) => f.wikidata_qid).filter(Boolean);
const today = new Date().toISOString().slice(0, 10);
/** @type {Record<string, number>} */
const counts = {};
for (let i = 0; i < ids.length; i += 50) {
  const url = `https://www.wikidata.org/w/api.php?${new URLSearchParams({
    action: 'wbgetentities',
    ids: ids.slice(i, i + 50).join('|'),
    props: 'sitelinks',
    format: 'json',
  })}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const json = await res.json();
  for (const [qid, e] of Object.entries(json.entities ?? {}))
    counts[qid] = Object.keys(/** @type {any} */ (e).sitelinks ?? {}).length;
}
for (const f of figures) {
  const n = f.wikidata_qid ? counts[f.wikidata_qid] : undefined;
  f.sitelinks = n === undefined ? null : { count: n, retrieved: today };
}
writeFileSync(FILE, JSON.stringify(figures, null, 2) + '\n');
console.log(figures.map((f) => `${f.id}: ${f.sitelinks?.count ?? 'none'}`).join('\n'));
