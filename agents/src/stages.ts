/**
 * The four agents and the code checks between them. A model's answer is never trusted as it
 * is: claims are kept only when the pipeline itself fetched the page and finds the quote in
 * it, when the quote states the value, and (after the verifier) when the source rule holds.
 */
import { registrableDomain, tierOf, type EvidenceSource } from '../../lib/agents/evidence.ts';
import { excerptAround, findQuote, normalizeForQuote } from '../../lib/agents/quote.ts';
import type { Budget } from './budget.ts';
import { tiers } from './config.ts';
import { runAgent } from './llm.ts';
import { COORDINATOR, RESEARCHER, TRANSLATOR, VERIFIER } from './prompts.ts';
import { snapshotsTaken, type Snapshot } from './snapshot.ts';

export const FIELDS = ['name', 'born', 'died', 'reign.start', 'reign.end', 'summary'] as const;
export type Field = (typeof FIELDS)[number];
const YEAR_FIELDS = new Set<Field>(['born', 'died', 'reign.start', 'reign.end']);

export interface Piece {
  id: string;
  title: string;
  kind: 'rulers';
  polity_id: string;
  polity_name: string;
  start: number;
  end: number;
  /** "caliph": the office, in the template summary and to pick the reign's title. */
  office: string;
  /** The polity is in data/muslim_rule.json (its rulers get the "islam" focus tag). */
  muslim_ruled: boolean;
}

export interface Subject {
  key: string;
  name_en: string;
  wikidata_qid: string | null;
}

export interface Claim {
  id: string;
  subject: string;
  field: Field;
  value: string;
  url: string;
  quote: string;
}

export interface Rejected {
  claim: Claim | null;
  subject: string;
  stage: 'code' | 'verifier' | 'source-rule' | 'conflict';
  reason: string;
}

export interface Verified {
  claim: Claim;
  sources: EvidenceSource[];
  certainty: 'high' | 'medium' | 'low';
  note: string | null;
}

// ---------- Coordinator ----------

export async function coordinate(gapReport: string, done: string[], budget: Budget) {
  const r = await runAgent<{ title: string; polity_id: string; start: number; end: number; office: string; rationale: string }>({
    name: 'coordinator',
    system: COORDINATOR,
    prompt: `Gap report:\n${gapReport}\n\nPieces already done (do not repeat):\n${done.join('\n') || '(none)'}\n\nChoose one piece from the candidates in the report.`,
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['title', 'polity_id', 'start', 'end', 'office', 'rationale'],
      properties: {
        title: { type: 'string', description: 'e.g. "Abbasid caliphs 750-1258"' },
        polity_id: { type: 'string', description: 'a polity id from the report' },
        start: { type: 'integer' },
        end: { type: 'integer' },
        office: { type: 'string', description: 'the ruler title in English, singular, e.g. caliph, sultan, emperor' },
        rationale: { type: 'string' },
      },
    },
    web: false,
    sources: false,
    budget,
    share: 0.03,
    effort: 'low',
    maxTurns: 3,
  });
  return r;
}

// ---------- Researcher ----------

const claimSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['field', 'value', 'url', 'quote'],
  properties: {
    field: { type: 'string', enum: [...FIELDS] },
    value: { type: 'string', description: 'CE year as an integer for dates; the name; or one summary sentence' },
    url: { type: 'string' },
    quote: { type: 'string', description: 'copied word for word from the page, 12-600 characters; checked with check_quote' },
  },
};

export async function researchRoster(piece: Piece, known: string[], budget: Budget) {
  return runAgent<{ subjects: { name_en: string; wikidata_qid: string | null; reign_start: number | null }[]; notes: string }>({
    name: 'researcher',
    system: RESEARCHER,
    prompt: `Piece: ${piece.title}. List every ${piece.office} of ${piece.polity_name} who ruled between ${piece.start} and ${piece.end}, in order of reign, with their Wikidata item where you can find it (wikidata_search, then wikidata_item to make sure it is the right person). Already in the atlas (skip them): ${known.join(', ') || 'none'}. This is only the list; facts with quotes come later. At most 50 names.`,
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['subjects', 'notes'],
      properties: {
        subjects: {
          type: 'array',
          maxItems: 50,
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['name_en', 'wikidata_qid', 'reign_start'],
            properties: { name_en: { type: 'string' }, wikidata_qid: { type: ['string', 'null'] }, reign_start: { type: ['integer', 'null'] } },
          },
        },
        notes: { type: 'string' },
      },
    },
    web: true,
    sources: true,
    budget,
    share: 0.2,
    effort: 'medium',
    maxTurns: 40,
  });
}

export async function researchFacts(piece: Piece, subjects: Subject[], budget: Budget, share: number) {
  return runAgent<{ subjects: { key: string; claims: Omit<Claim, 'id' | 'subject'>[] }[]; notes: string }>({
    name: 'researcher',
    system: RESEARCHER,
    prompt: [
      `Piece: ${piece.title} (${piece.office}s of ${piece.polity_name}).`,
      'For each person below, find and quote: name (as a reference work writes it), reign.start and reign.end (CE years of this reign as ' + piece.office + '), born and died (CE years, only if a source states them), and at most one summary sentence of your own (under 30 words) that a quoted passage supports.',
      'Start with each Wikidata item (wikidata_item): referenced statements there are strong sources. Then a reference work for every fact.',
      '',
      ...subjects.map((s) => `- key "${s.key}": ${s.name_en}${s.wikidata_qid ? ` (${s.wikidata_qid})` : ''}`),
    ].join('\n'),
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['subjects', 'notes'],
      properties: {
        subjects: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['key', 'claims'],
            properties: { key: { type: 'string' }, claims: { type: 'array', maxItems: 16, items: claimSchema } },
          },
        },
        notes: { type: 'string' },
      },
    },
    web: true,
    sources: true,
    budget,
    share,
    effort: 'medium',
    maxTurns: 80,
  });
}

/** The page this run fetched for a URL (claims about pages we never fetched are refused). */
async function fetched(url: string): Promise<Snapshot | null> {
  let key: string;
  try {
    key = new URL(url).toString();
  } catch {
    return null;
  }
  const p = snapshotsTaken().get(key) ?? snapshotsTaken().get(url);
  return p ? p.catch(() => null) : null;
}

/** Code gate after the researcher: the page was fetched, the quote is on it and states the value. */
export async function gateClaim(c: Claim): Promise<string | null> {
  const s = await fetched(c.url);
  if (!s) return 'the page was not read through the pipeline (read_source)';
  if (!findQuote(s.text, c.quote)) return 'quote not found on the page';
  if (YEAR_FIELDS.has(c.field)) {
    if (!/^-?\d{1,4}$/.test(c.value) || c.value === '0' || c.value === '-0') return `not a CE year: "${c.value}"`;
    const digits = c.value.replace('-', '');
    if (!new RegExp(`(^|\\D)${digits}(\\D|$)`).test(c.quote)) return `the quote does not state ${c.value}`;
  }
  if (c.field === 'name' && !normalizeForQuote(c.quote).includes(normalizeForQuote(c.value)))
    return 'the quote does not contain the name';
  if (c.field === 'summary' && (c.value.length > 220 || c.value.split(/\s+/).length > 40)) return 'summary sentence too long';
  return null;
}

export async function evidenceSource(c: { url: string; quote: string }, foundBy: 'researcher' | 'verifier'): Promise<Omit<EvidenceSource, 'source_id'> & { snapshot: Snapshot } | null> {
  const s = await fetched(c.url);
  const m = s ? findQuote(s.text, c.quote) : null;
  if (!s || !m) return null;
  return {
    url: s.url,
    quote: c.quote.trim(),
    excerpt: excerptAround(s.text, m, 400).slice(0, 2400),
    snapshot_sha256: s.sha256,
    archive_url: null,
    retrieved_at: s.retrieved_at,
    found_by: foundBy,
    snapshot: s,
  };
}

// ---------- Verifier ----------

interface Verdict {
  claim_id: string;
  verdict: 'confirmed' | 'rejected' | 'conflict';
  certainty: 'high' | 'medium' | 'low';
  reason: string;
  second_source: { url: string; quote: string } | null;
  conflict_note: string | null;
}

export async function verify(claims: (Claim & { subject_name: string; excerpt: string })[], budget: Budget, share: number) {
  return runAgent<{ verdicts: Verdict[] }>({
    name: 'verifier',
    system: VERIFIER,
    prompt: [
      'Claims to check (each with the excerpt of its page around the quote, as fetched):',
      ...claims.map((c) =>
        JSON.stringify({
          claim_id: c.id,
          person: c.subject_name,
          field: c.field,
          value: c.value,
          url: c.url,
          source_tier: tierOf({ url: c.url, quote: c.quote, excerpt: c.excerpt }, tiers),
          quote: c.quote,
          excerpt: c.excerpt.slice(0, 1200),
        }),
      ),
    ].join('\n'),
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['verdicts'],
      properties: {
        verdicts: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['claim_id', 'verdict', 'certainty', 'reason', 'second_source', 'conflict_note'],
            properties: {
              claim_id: { type: 'string' },
              verdict: { type: 'string', enum: ['confirmed', 'rejected', 'conflict'] },
              certainty: { type: 'string', enum: ['high', 'medium', 'low'] },
              reason: { type: 'string' },
              second_source: {
                anyOf: [
                  { type: 'null' },
                  { type: 'object', additionalProperties: false, required: ['url', 'quote'], properties: { url: { type: 'string' }, quote: { type: 'string' } } },
                ],
              },
              conflict_note: { type: ['string', 'null'] },
            },
          },
        },
      },
    },
    web: true,
    sources: true,
    budget,
    share,
    effort: 'high',
    maxTurns: 80,
  });
}

/**
 * After the verifier: keep a claim only if the verifier confirmed it AND, counting only sources
 * whose quotes the code finds on pages it fetched, the source rule holds.
 */
export async function settle(
  claim: Claim,
  first: Omit<EvidenceSource, 'source_id'>,
  v: Verdict | undefined,
): Promise<{ ok: Verified } | { rejected: Rejected } | { conflict: Rejected }> {
  if (!v) return { rejected: { claim, subject: claim.subject, stage: 'verifier', reason: 'the verifier gave no verdict' } };
  if (v.verdict === 'rejected') return { rejected: { claim, subject: claim.subject, stage: 'verifier', reason: v.reason } };
  if (v.verdict === 'conflict')
    return { conflict: { claim, subject: claim.subject, stage: 'conflict', reason: v.conflict_note ?? v.reason } };
  const sources: Omit<EvidenceSource, 'source_id'>[] = [first];
  let note = v.reason;
  if (v.second_source) {
    const second = await evidenceSource(v.second_source, 'verifier');
    const ok =
      second &&
      registrableDomain(second.url, tiers) !== registrableDomain(first.url, tiers) &&
      (!YEAR_FIELDS.has(claim.field) || new RegExp(`(^|\\D)${claim.value.replace('-', '')}(\\D|$)`).test(second.quote));
    if (ok) {
      const { snapshot: _s, ...rest } = second;
      sources.push(rest);
    } else note = `${note} (second source not accepted: quote not found, same site, or the year is not in it)`;
  }
  const t = sources.map((s) => ({ tier: tierOf(s, tiers), site: registrableDomain(s.url, tiers) }));
  const rule = t.some((x) => x.tier === 1) || new Set(t.filter((x) => x.tier === 2).map((x) => x.site)).size >= 2;
  if (!rule)
    return {
      rejected: {
        claim,
        subject: claim.subject,
        stage: 'source-rule',
        reason: `no tier-1 source and fewer than two independent tier-2 sources (${t.map((x) => `${x.site}: tier ${x.tier}`).join(', ')})`,
      },
    };
  return { ok: { claim, sources: sources as EvidenceSource[], certainty: v.certainty, note } };
}

// ---------- Translator ----------

export async function translate(
  items: { key: string; name_en: string; summary_en: string; wikidata_label_ar: string | null }[],
  budget: Budget,
  share = 0.15,
) {
  return runAgent<{ items: { key: string; name_ar: string; summary_ar: string; uncertain_terms: { term: string; note: string }[] }[] }>({
    name: 'translator',
    system: TRANSLATOR,
    prompt: `Draft Arabic for these records:\n${items.map((i) => JSON.stringify(i)).join('\n')}`,
    schema: {
      type: 'object',
      additionalProperties: false,
      required: ['items'],
      properties: {
        items: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['key', 'name_ar', 'summary_ar', 'uncertain_terms'],
            properties: {
              key: { type: 'string' },
              name_ar: { type: 'string' },
              summary_ar: { type: 'string' },
              uncertain_terms: {
                type: 'array',
                items: { type: 'object', additionalProperties: false, required: ['term', 'note'], properties: { term: { type: 'string' }, note: { type: 'string' } } },
              },
            },
          },
        },
      },
    },
    web: false,
    sources: false,
    budget,
    share,
    effort: 'low',
    maxTurns: 3,
  });
}
