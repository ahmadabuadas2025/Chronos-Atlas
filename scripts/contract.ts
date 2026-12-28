/**
 * The data contract for chronos-research-crew: every table's Zod schema (lib/data/schema.ts) and
 * the evidence schema (lib/agents/evidence.ts) as JSON Schema 2020-12, plus the rules JSON Schema
 * cannot express and the source tiers. Written to schema/data-contract.json on every build
 * (prebuild) and checked in CI (`--check`: fails when the committed file is stale).
 *
 * Versioning: `version` is MAJOR.MINOR. MINOR goes up by itself whenever the schemas change;
 * raise CONTRACT_MAJOR (and set MINOR to 0 by deleting the file's version) for a breaking change.
 * `hash` is the SHA-256 of the schemas, so the crew can pin exactly what it validated against.
 *
 * Zod 4 schemas are converted with Zod's own z.toJSONSchema: zod-to-json-schema supports Zod 3
 * only and returns an empty schema for these.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { evidenceRecord } from '../lib/agents/evidence';
import { tables } from '../lib/data/schema';

const CONTRACT_MAJOR = 1;
const OUT = join(process.cwd(), 'schema', 'data-contract.json');
const check = process.argv.includes('--check');

const json = (s: z.ZodType) =>
  z.toJSONSchema(s, { io: 'input', unrepresentable: 'any', target: 'draft-2020-12' });

const schemas = {
  tables: Object.fromEntries(Object.entries(tables).map(([k, s]) => [k, json(s)])),
  evidence: json(z.array(evidenceRecord)),
};
const tiers = JSON.parse(
  readFileSync(join(process.cwd(), 'agents', 'config', 'source-tiers.json'), 'utf8'),
);
const hash = createHash('sha256').update(JSON.stringify({ schemas, tiers })).digest('hex');

const old = existsSync(OUT)
  ? (JSON.parse(readFileSync(OUT, 'utf8')) as { version?: string; hash?: string })
  : null;
const [oldMajor, oldMinor] = (old?.version ?? '').split('.').map(Number);
const version =
  oldMajor === CONTRACT_MAJOR && Number.isInteger(oldMinor)
    ? `${CONTRACT_MAJOR}.${old?.hash === hash ? oldMinor : (oldMinor ?? 0) + 1}`
    : `${CONTRACT_MAJOR}.0`;

const contract = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  $id: 'https://raw.githubusercontent.com/ahmadabuadas2025/Chronos-Atlas/main/schema/data-contract.json',
  title: 'Chronos Atlas data contract',
  version,
  hash,
  generated_from: [
    'lib/data/schema.ts',
    'lib/agents/evidence.ts',
    'agents/config/source-tiers.json',
    'scripts/contract.ts',
  ],
  how_to_submit: {
    branch: 'research-crew/<piece>-<YYYY-MM-DD>, one piece per pull request, against main',
    files:
      'data/<table>.json (whole arrays, JSON.stringify(x, null, 2) + "\n", LF), data/evidence.json, docs/arabic-review.md (run `node scripts/i18n.mjs`)',
    max_records_per_pr: 50,
    required_checks: [
      'quote-check',
      'source-rule',
      'conflicts',
      'religious-drafts',
      'data-validation',
      'check',
    ],
    auto_merge:
      'only when every required check passes and the repository variable AGENT_AUTOMERGE is "on"',
  },
  rules: [
    'Calendar years are integers from -5000 to 2026; negative = BCE; there is no year 0. Deep time uses { ago } (years ago, > 7025, <= 13.82e9).',
    'Every record has certainty, source_ids (>= 1, each an id in sources), created_by, agent_model (required when created_by is agent), review_status, updated_at.',
    'Records written by agents: created_by "agent", agent_model = the model id, review_status "agent_verified", verified_by null.',
    'Religious records (figures of kind prophet or with is_companion, events of category religious, anything religious: true, the sacred_sequence table) are only ever review_status "draft"; never agent_verified.',
    'Prophets and companions never have an image (image_id null). Names never contain honorifics.',
    'Every localized text is { en, ar, ar_reviewed }; Arabic is in logical order (first code point first); agents set ar_reviewed false.',
    'Every agent_verified record has one evidence entry per stated fact (figures: name, born, died, reign.start, reign.end where present), with record = "<table>/<id>" and source_ids equal to the record\'s.',
    'Each evidence source has the page URL, a quote of 12-600 characters found word for word in its excerpt (whitespace, case and diacritics ignored), the excerpt (<= 2400 characters around the quote), the snapshot SHA-256 and an archive URL when one exists.',
    'Source rule: a fact needs one tier-1 source, or two tier-1/2 sources on different registrable domains. Tier 3 never counts. Wikidata is tier 1 only for a statement whose quoted line has a reference other than "imported from" a Wikimedia project ("| refs: none" = tier 3).',
    'No evidence entry may have verdict "conflict" unless conflict.resolved_by is set.',
    'Ids are stable kebab-case slugs, unique per table.',
  ],
  source_tiers: tiers,
  tables: schemas.tables,
  evidence: schemas.evidence,
};

const text = `${JSON.stringify(contract, null, 2)}\n`;
if (check) {
  if (!old || old.hash !== hash) {
    console.error('schema/data-contract.json is stale: run `npm run contract` and commit it.');
    process.exit(1);
  }
  console.log(`Data contract ${old.version} is current.`);
} else {
  mkdirSync(dirname(OUT), { recursive: true });
  if (!existsSync(OUT) || readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') !== text)
    writeFileSync(OUT, text);
  console.log(`Data contract ${version} (${hash.slice(0, 12)}) -> schema/data-contract.json`);
}
