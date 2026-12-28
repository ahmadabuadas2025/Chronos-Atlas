/**
 * npm run validate:data: checks every table in data/ and, when they are built, the border
 * files in public/data/geo/ (npm run geo:build). Exits 1 on any error; warnings (e.g.
 * unreviewed religious records) are listed.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tables, type TableName } from '../lib/data/schema';
import { validateDataset } from '../lib/data/validate';
import { validateEvidence } from '../lib/agents/checks';

const root = join(import.meta.dirname, '..');
const geo = join(root, 'public', 'data', 'geo');
const readJson = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const raw = Object.fromEntries(
  (Object.keys(tables) as TableName[]).map((t) => [t, readJson(join(root, 'data', `${t}.json`))]),
) as Record<TableName, unknown>;

/** Snapshot ids present in each level of detail. */
function geoIds(): Record<string, Set<string>> | undefined {
  if (!existsSync(join(geo, 'manifest.json'))) return undefined;
  const lod0 = new Set<string>();
  for (const f of readdirSync(join(geo, 'lod0')))
    for (const feat of readJson(join(geo, 'lod0', f)).f as { i: string }[]) lod0.add(feat.i);
  const indexed = (lod: number) => {
    const ids = new Set<string>();
    const dir = join(geo, `lod${lod}`, 'index');
    for (const f of readdirSync(dir))
      for (const e of readJson(join(dir, f)) as [string][]) ids.add(e[0]);
    for (const id of ids) if (!existsSync(join(geo, `lod${lod}`, `${id}.json`))) ids.delete(id);
    return ids;
  };
  return { lod0, lod1: indexed(1), lod2: indexed(2) };
}

const geoFeatureIds = geoIds();
const { errors, warnings } = validateDataset(raw, { geoFeatureIds });
// Evidence for the Historian agents' records (data/evidence.json; outside the app's tables).
const evidence = validateEvidence(
  readJson(join(root, 'data', 'evidence.json')),
  raw as unknown as Record<string, (Record<string, unknown> & { id: string })[]>,
);
errors.push(...evidence.errors);
if (!geoFeatureIds)
  warnings.unshift('Border files not built (npm run geo:build); skipped the geometry check.');
const counts = (Object.keys(tables) as TableName[])
  .map((t) => `${t} ${(raw[t] as unknown[]).length}`)
  .join(', ');
console.log(`Evidence: ${evidence.evidence.length} facts`);
console.log(`Checked: ${counts}`);
if (warnings.length) console.log(`\n${warnings.length} warning(s):\n  ${warnings.join('\n  ')}`);
if (errors.length) {
  console.error(`\n${errors.length} error(s):\n  ${errors.slice(0, 200).join('\n  ')}`);
  process.exit(1);
}
console.log('\nData is valid.');
