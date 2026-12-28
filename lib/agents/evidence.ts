/**
 * Evidence for records written by the Historian agents (agents/): one entry per fact (a
 * record field), with every source that supports it. Kept in data/evidence.json, outside the
 * app's tables (the app never reads it); checked by `npm run validate:data` and by the
 * agent-checks workflow (scripts/agents/checks.ts). Pure: no file or network access here.
 *
 * The rules, each a CI job of its own:
 * - quote-check: every quote is in its excerpt (and in the full snapshot when it is on disk).
 * - source-rule: every confirmed fact has one tier-1 source, or two tier-1/2 sources from
 *   independent sites; and every fact of an agent-verified record is covered and matches.
 * - conflicts: no unresolved conflict, no rejected evidence behind a published record.
 * - religious: a religious record added or changed by an agent is a draft.
 */
import { z } from 'zod';
import { lineWithQuote, MAX_QUOTE, MIN_QUOTE, quoteIn } from './quote';

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const https = z.url({ protocol: /^https$/ });

export const evidenceSource = z
  .object({
    /** A record in data/sources.json (one per cited page). */
    source_id: slug,
    url: https,
    quote: z.string().min(MIN_QUOTE).max(MAX_QUOTE),
    /** The page text around the quote, cut by the pipeline's code (never written by a model). */
    excerpt: z.string().min(MIN_QUOTE).max(2400),
    /** SHA-256 of the whole page text, kept in data/raw/snapshots/<sha256>.txt (not in git). */
    snapshot_sha256: z.string().regex(/^[0-9a-f]{64}$/),
    /** The Wayback Machine copy, when saving it worked. */
    archive_url: https.nullable(),
    retrieved_at: z.iso.datetime(),
    found_by: z.enum(['researcher', 'verifier']),
  })
  .strict();

export const evidenceRecord = z
  .object({
    id: slug,
    /** "figures/<id>" or "events/<id>". */
    record: z.string().regex(/^(figures|events)\/[a-z0-9]+(?:-[a-z0-9]+)*$/),
    /** "name", "born", "died", "reign.start", "reign.end", "summary". */
    field: z.string().min(1),
    /** The value as written in the record ("786", "Harun al-Rashid", a summary sentence). */
    value: z.string().min(1),
    sources: z.array(evidenceSource).min(1),
    source_ids: z.array(slug).min(1),
    verdict: z.enum(['confirmed', 'rejected', 'conflict']),
    certainty: z.enum(['high', 'medium', 'low', 'traditional']),
    /** What disagrees (sources, values); resolved_by names the person who settled it. */
    conflict: z
      .object({ note: z.string().min(1), resolved_by: z.string().min(1).nullable() })
      .strict()
      .nullable(),
    verifier_note: z.string().nullable(),
    run_id: z.string().min(1),
    agent_model: z.string().min(1),
    updated_at: z.iso.date(),
  })
  .strict();

export type EvidenceSource = z.infer<typeof evidenceSource>;
export type Evidence = z.infer<typeof evidenceRecord>;

// ---------- Source tiers ----------

export interface TierConfig {
  tier1: { domains: string[]; url_prefixes: string[]; host_suffixes: string[] };
  tier2: { domains: string[]; url_prefixes: string[]; host_suffixes: string[] };
  public_suffixes_2: string[];
}

export type Tier = 1 | 2 | 3;

const hostOf = (url: string) => new URL(url).hostname.toLowerCase().replace(/^www\./, '');

/** The site a URL belongs to ("en.wikipedia.org" → "wikipedia.org", "x.ox.ac.uk" → "ox.ac.uk"). */
export function registrableDomain(url: string, cfg: TierConfig): string {
  const labels = hostOf(url).split('.');
  const two = labels.slice(-2).join('.');
  return cfg.public_suffixes_2.includes(two) ? labels.slice(-3).join('.') : two;
}

function inTier(url: string, t: TierConfig['tier1']): boolean {
  const host = hostOf(url);
  return (
    t.domains.some((d) => host === d || host.endsWith(`.${d}`)) ||
    t.url_prefixes.some((p) => url.startsWith(p)) ||
    t.host_suffixes.some((s) => host.endsWith(s))
  );
}

/** Wikidata statements are rendered one per line, ending in "| refs: …" or "| refs: none". */
export const WIKIDATA_NO_REFS = '| refs: none';

/** Branches whose pull requests come from agents: the Historian pipeline and chronos-research-crew. */
export const AGENT_BRANCH_PREFIXES = ['agents/', 'research-crew/'] as const;
export const isAgentBranch = (branch: string) =>
  AGENT_BRANCH_PREFIXES.some((p) => branch.startsWith(p));

/**
 * The tier of one source. Wikidata is tier 1 only when the quoted statement line has a real
 * reference; otherwise it is tier 3 (it still helps find sources).
 */
export function tierOf(
  src: Pick<EvidenceSource, 'url' | 'quote' | 'excerpt'>,
  cfg: TierConfig,
): Tier {
  if (registrableDomain(src.url, cfg) === 'wikidata.org') {
    const line = lineWithQuote(src.excerpt, src.quote);
    return line && line.includes('| refs: ') && !line.includes(WIKIDATA_NO_REFS) ? 1 : 3;
  }
  if (inTier(src.url, cfg.tier1)) return 1;
  if (inTier(src.url, cfg.tier2)) return 2;
  return 3;
}

// ---------- Rules ----------

export interface Finding {
  rule: 'quote-check' | 'source-rule' | 'conflicts' | 'religious';
  where: string;
  message: string;
}

/** quote-check: the quote is in the excerpt, and in the full snapshot when one is given. */
export function checkQuotes(
  ev: Evidence,
  readSnapshot?: (sha256: string) => { text: string; sha256: string } | null,
): Finding[] {
  const out: Finding[] = [];
  ev.sources.forEach((s, i) => {
    const where = `evidence/${ev.id} sources[${i}]`;
    if (!quoteIn(s.excerpt, s.quote))
      out.push({ rule: 'quote-check', where, message: `quote not in its excerpt (${s.url})` });
    const snap = readSnapshot?.(s.snapshot_sha256);
    if (snap) {
      if (snap.sha256 !== s.snapshot_sha256)
        out.push({ rule: 'quote-check', where, message: 'snapshot file does not match its hash' });
      else if (!quoteIn(snap.text, s.quote))
        out.push({ rule: 'quote-check', where, message: `quote not in the snapshot (${s.url})` });
      else if (!quoteIn(snap.text, s.excerpt.slice(0, 200)))
        out.push({ rule: 'quote-check', where, message: 'excerpt not taken from the snapshot' });
    }
  });
  return out;
}

/** source-rule for one fact: one tier-1 source, or two tier-1/2 from independent sites. */
export function checkSourceRule(ev: Evidence, cfg: TierConfig): Finding[] {
  if (ev.verdict !== 'confirmed') return [];
  const tiers = ev.sources.map((s) => ({
    tier: tierOf(s, cfg),
    site: registrableDomain(s.url, cfg),
  }));
  if (tiers.some((t) => t.tier === 1)) return [];
  const sites = new Set(tiers.filter((t) => t.tier === 2).map((t) => t.site));
  if (sites.size >= 2) return [];
  return [
    {
      rule: 'source-rule',
      where: `evidence/${ev.id}`,
      message: `"${ev.field}" needs one tier-1 source or two independent tier-1/2 sources (has: ${tiers.map((t) => `${t.site} (tier ${t.tier})`).join(', ')})`,
    },
  ];
}

/** conflicts: no unresolved conflict; rejected evidence never stands behind a record. */
export function checkConflicts(ev: Evidence): Finding[] {
  const where = `evidence/${ev.id}`;
  if (ev.verdict === 'conflict' && !ev.conflict?.resolved_by)
    return [
      {
        rule: 'conflicts',
        where,
        message: `unresolved conflict on "${ev.field}": ${ev.conflict?.note ?? 'no note'}`,
      },
    ];
  if (ev.verdict === 'rejected')
    return [{ rule: 'conflicts', where, message: `rejected evidence kept for "${ev.field}"` }];
  return [];
}

type AnyRecord = Record<string, unknown> & { id: string };

/** The value a record holds for an evidenced field, as a string (null: the record has none). */
export function recordValue(record: AnyRecord, field: string): string | null {
  const year = (v: unknown) =>
    v && typeof v === 'object' && 'year' in v ? String((v as { year: number }).year) : null;
  const reign = (record.reigns as { valid: { start: number; end: number } }[] | undefined)?.[0];
  switch (field) {
    case 'name':
      return (record.name as { en: string } | undefined)?.en ?? null;
    case 'born':
      return year(record.born);
    case 'died':
      return year(record.died);
    case 'reign.start':
      return reign ? String(reign.valid.start) : null;
    case 'reign.end':
      return reign ? String(reign.valid.end) : null;
    case 'summary':
      return (record.summary as { en: string } | undefined)?.en ?? null;
    default:
      return null;
  }
}

/** Fields every agent-verified figure must back with confirmed evidence (when it has them). */
export const FIGURE_FACTS = ['name', 'born', 'died', 'reign.start', 'reign.end'] as const;

/**
 * source-rule, record level: each fact of an agent-verified figure is backed by confirmed
 * evidence whose value is the record's value. A summary sentence that is evidenced must
 * appear in the record's summary.
 */
export function checkCoverage(table: string, record: AnyRecord, evs: Evidence[]): Finding[] {
  const out: Finding[] = [];
  const where = `${table}/${record.id}`;
  if (evs.length === 0)
    return [{ rule: 'source-rule', where, message: 'agent-verified record without evidence' }];
  if (table === 'figures')
    for (const f of FIGURE_FACTS) {
      const v = recordValue(record, f);
      if (v === null) continue;
      const ok = evs.some((e) => e.field === f && e.verdict === 'confirmed' && e.value === v);
      if (!ok)
        out.push({
          rule: 'source-rule',
          where,
          message: `"${f}" = ${v} has no confirmed evidence with that value`,
        });
    }
  for (const e of evs) {
    if (e.field === 'summary') {
      const s = recordValue(record, 'summary') ?? '';
      if (!s.includes(e.value))
        out.push({
          rule: 'source-rule',
          where,
          message: 'evidenced summary sentence is not in the summary',
        });
      continue;
    }
    const v = recordValue(record, e.field);
    if (v !== null && e.verdict === 'confirmed' && e.value !== v)
      out.push({
        rule: 'source-rule',
        where,
        message: `evidence ${e.id} says ${e.field} = ${e.value}, record has ${v}`,
      });
  }
  return out;
}

/** A record of religious kind (it never goes live without a human approving it). */
export function isReligiousRecord(table: string, r: Record<string, unknown>): boolean {
  if (table === 'sacred_sequence') return true;
  if (r.religious === true) return true;
  if (table === 'figures') return r.kind === 'prophet' || r.is_companion === true;
  if (table === 'events') return r.category === 'religious';
  return false;
}

/**
 * religious: no religious record is ever agent-verified; and on an agent PR (`agentPr`) every
 * religious record added or changed (compared with the base branch) is a draft. People approve
 * religious records through /review in their own commits, which this does not block.
 * `base` maps "table/id" to the record's JSON on the base branch.
 */
export function checkReligious(
  tables: Record<string, AnyRecord[]>,
  base: Map<string, string>,
  agentPr: boolean,
): Finding[] {
  const out: Finding[] = [];
  for (const [table, rows] of Object.entries(tables))
    for (const r of rows) {
      if (!isReligiousRecord(table, r)) continue;
      const key = `${table}/${r.id}`;
      const changed = base.get(key) !== JSON.stringify(r);
      if (r.review_status === 'agent_verified')
        out.push({
          rule: 'religious',
          where: key,
          message: 'religious records are never agent-verified (draft only)',
        });
      else if (agentPr && changed && r.review_status !== 'draft')
        out.push({
          rule: 'religious',
          where: key,
          message: `an agent's religious record must be a draft (is ${String(r.review_status)})`,
        });
    }
  return out;
}
