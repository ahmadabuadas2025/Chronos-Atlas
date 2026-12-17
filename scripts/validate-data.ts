/**
 * npm run validate:data: checks every table in data/ and the simplified borders in
 * public/data/geo/. Exits 1 on any error; warnings (e.g. unreviewed religious records) are listed.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tables, type TableName } from '../lib/data/schema';
import { validateDataset } from '../lib/data/validate';

const root = join(import.meta.dirname, '..');
const raw = Object.fromEntries(
  (Object.keys(tables) as TableName[]).map((t) => [
    t,
    JSON.parse(readFileSync(join(root, 'data', `${t}.json`), 'utf8')),
  ]),
) as Record<TableName, unknown>;
const geoFeatureIds = Object.fromEntries(
  [0, 1, 2].map((l) => {
    const file = `borders-lod${l}.geojson`;
    const fc = JSON.parse(readFileSync(join(root, 'public', 'data', 'geo', file), 'utf8')) as {
      features: { properties: { id: string } }[];
    };
    return [file, new Set(fc.features.map((f) => f.properties.id))];
  }),
);

const { errors, warnings } = validateDataset(raw, { geoFeatureIds });
const counts = (Object.keys(tables) as TableName[])
  .map((t) => `${t} ${(raw[t] as unknown[]).length}`)
  .join(', ');
console.log(`Checked: ${counts}`);
if (warnings.length) console.log(`\n${warnings.length} warning(s):\n  ${warnings.join('\n  ')}`);
if (errors.length) {
  console.error(`\n${errors.length} error(s):\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log('\nData is valid.');
