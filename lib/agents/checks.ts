/**
 * All agent-evidence checks over a dataset, grouped by CI job (pure; the CLI is
 * scripts/agents/checks.ts, the jobs are .github/workflows/agent-checks.yml).
 */
import {
  checkConflicts,
  checkCoverage,
  checkQuotes,
  checkReligious,
  checkSourceRule,
  evidenceRecord,
  type Evidence,
  type Finding,
  type TierConfig,
} from './evidence';

type Row = Record<string, unknown> & { id: string };

export interface AgentCheckInput {
  /** The data tables (at least sources, events, figures, documents, sacred_sequence). */
  tables: Record<string, Row[]>;
  /** data/evidence.json as read (validated here). */
  evidence: unknown;
  tiers: TierConfig;
  /** "table/id" → record JSON on the base branch (empty: everything counts as new). */
  base?: Map<string, string>;
  /** The change comes from an agent branch (agents/… or research-crew/…; see isAgentBranch). */
  agentPr?: boolean;
  /** Full page text by SHA-256, when the snapshot is on disk (local runs). */
  readSnapshot?: (sha256: string) => { text: string; sha256: string } | null;
}

export interface AgentCheckReport {
  /** Schema and references of data/evidence.json (also run by `npm run validate:data`). */
  schema: string[];
  findings: Finding[];
}

/** Schema + references of the evidence file. */
export function validateEvidence(
  raw: unknown,
  tables: Record<string, Row[]>,
): { evidence: Evidence[]; errors: string[] } {
  const errors: string[] = [];
  if (!Array.isArray(raw)) return { evidence: [], errors: ['evidence: not an array'] };
  const evidence: Evidence[] = [];
  raw.forEach((row, i) => {
    const r = evidenceRecord.safeParse(row);
    const id = (row as { id?: string })?.id ?? `#${i}`;
    if (r.success) evidence.push(r.data);
    else
      for (const issue of r.error.issues)
        errors.push(`evidence/${id}: ${issue.path.join('.') || '(record)'}: ${issue.message}`);
  });
  const seen = new Set<string>();
  const ids = (t: string) => new Set((tables[t] ?? []).map((r) => r.id));
  const known = { figures: ids('figures'), events: ids('events'), sources: ids('sources') };
  for (const e of evidence) {
    if (seen.has(e.id)) errors.push(`evidence/${e.id}: duplicate id`);
    seen.add(e.id);
    const [table, id] = e.record.split('/') as ['figures' | 'events', string];
    if (!known[table].has(id)) errors.push(`evidence/${e.id}: record ${e.record} not found`);
    const cited = new Set(e.sources.map((s) => s.source_id));
    for (const s of cited)
      if (!known.sources.has(s)) errors.push(`evidence/${e.id}: source "${s}" not in sources`);
    if (cited.size !== e.source_ids.length || e.source_ids.some((s) => !cited.has(s)))
      errors.push(`evidence/${e.id}: source_ids must list exactly the sources' source_id`);
  }
  return { evidence, errors };
}

export function runAgentChecks(input: AgentCheckInput): AgentCheckReport {
  const { evidence, errors } = validateEvidence(input.evidence, input.tables);
  const findings: Finding[] = [];
  for (const ev of evidence) {
    findings.push(...checkQuotes(ev, input.readSnapshot));
    findings.push(...checkSourceRule(ev, input.tiers));
    findings.push(...checkConflicts(ev));
  }
  const byRecord = new Map<string, Evidence[]>();
  for (const ev of evidence) byRecord.set(ev.record, [...(byRecord.get(ev.record) ?? []), ev]);
  for (const table of ['figures', 'events'])
    for (const r of input.tables[table] ?? [])
      if (r.review_status === 'agent_verified')
        findings.push(...checkCoverage(table, r, byRecord.get(`${table}/${r.id}`) ?? []));
  findings.push(...checkReligious(input.tables, input.base ?? new Map(), input.agentPr ?? false));
  return { schema: errors, findings };
}
