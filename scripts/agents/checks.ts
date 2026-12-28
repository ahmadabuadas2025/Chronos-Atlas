/**
 * The agent-checks CI jobs (.github/workflows/agent-checks.yml), one rule per run:
 *   tsx scripts/agents/checks.ts <quote-check|source-rule|conflicts|religious|all>
 * Deterministic: no model, no network. Reads data/*.json, data/evidence.json and the tier
 * list (agents/config/source-tiers.json). The religious rule compares with the base branch
 * (BASE_REF, default origin/main) and is strict when the branch is an agent branch (agents/… or research-crew/…,
 * from HEAD_REF or the current branch). Full page snapshots in data/raw/snapshots/ are
 * checked too when present (local runs; they are not in git).
 * Each failure is printed as a GitHub annotation; exit 1 if any.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runAgentChecks } from '../../lib/agents/checks';
import { isAgentBranch, type TierConfig } from '../../lib/agents/evidence';

const RULES = ['quote-check', 'source-rule', 'conflicts', 'religious'] as const;
type Rule = (typeof RULES)[number];

const root = join(import.meta.dirname, '..', '..');
const arg = process.argv[2] ?? 'all';
if (arg !== 'all' && !(RULES as readonly string[]).includes(arg)) {
  console.error(`usage: checks.ts <${RULES.join('|')}|all>`);
  process.exit(2);
}
const rules: Rule[] = arg === 'all' ? [...RULES] : [arg as Rule];

const TABLES = ['sources', 'events', 'figures', 'documents', 'sacred_sequence'];
const readJson = (p: string) => JSON.parse(readFileSync(p, 'utf8')) as unknown;
type Row = Record<string, unknown> & { id: string };
const tables = Object.fromEntries(
  TABLES.map((t) => [t, readJson(join(root, 'data', `${t}.json`)) as Row[]]),
);

const git = (...a: string[]) =>
  execFileSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
const branch =
  process.env.HEAD_REF ||
  (() => {
    try {
      return git('rev-parse', '--abbrev-ref', 'HEAD').trim();
    } catch {
      return '';
    }
  })();
const agentPr = isAgentBranch(branch);

/** Records on the base branch, for "added or changed" (religious rule). */
function baseRecords(): Map<string, string> {
  const ref = process.env.BASE_REF || 'origin/main';
  const out = new Map<string, string>();
  for (const t of TABLES.filter((x) => x !== 'sources'))
    try {
      for (const r of JSON.parse(git('show', `${ref}:data/${t}.json`)) as Row[])
        out.set(`${t}/${r.id}`, JSON.stringify(r));
    } catch {
      console.log(`(no ${t} on ${ref}: every ${t} record counts as new)`);
    }
  return out;
}

const snapDir = join(root, 'data', 'raw', 'snapshots');
const readSnapshot = (sha: string) => {
  const p = join(snapDir, `${sha}.txt`);
  if (!existsSync(p)) return null;
  const text = readFileSync(p, 'utf8');
  return { text, sha256: createHash('sha256').update(text, 'utf8').digest('hex') };
};

const report = runAgentChecks({
  tables,
  evidence: readJson(join(root, 'data', 'evidence.json')),
  tiers: readJson(join(root, 'agents', 'config', 'source-tiers.json')) as TierConfig,
  base: rules.includes('religious') ? baseRecords() : new Map(),
  agentPr,
  readSnapshot,
});

const esc = (s: string) => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
let failed = 0;
for (const e of report.schema) {
  console.log(`::error file=data/evidence.json,title=evidence schema::${esc(e)}`);
  failed++;
}
for (const f of report.findings.filter((x) => rules.includes(x.rule))) {
  console.log(
    `::error file=data/evidence.json,title=${f.rule}::${esc(`${f.where}: ${f.message}`)}`,
  );
  failed++;
}
const ev = Array.isArray(readJson(join(root, 'data', 'evidence.json')))
  ? (readJson(join(root, 'data', 'evidence.json')) as unknown[]).length
  : 0;
console.log(
  `${rules.join(', ')}: ${failed ? `${failed} failure(s)` : 'passed'} (${ev} evidence entries; branch ${branch || '?'}${agentPr ? ', agent branch' : ''})`,
);
process.exit(failed ? 1 : 0);
