/**
 * Verified facts → atlas records (figures), their sources and evidence entries. Only facts that
 * survived the verifier and the source rule are used; a person without a verified name and
 * reign, or with two verified values for one fact, is left out and listed in the PR.
 */
import { createHash } from 'node:crypto';
import { normalizeForQuote } from '../../lib/agents/quote.ts';
import type { Evidence, EvidenceSource } from '../../lib/agents/evidence.ts';
import { registrableDomain } from '../../lib/agents/evidence.ts';
import { MODEL, tiers } from './config.ts';
import type { Field, Piece, Rejected, Subject, Verified } from './stages.ts';

type Row = Record<string, unknown> & { id: string };

export interface Draft {
  subject: Subject;
  id: string;
  name_en: string;
  reign: { start: number; end: number };
  born: number | null;
  died: number | null;
  summary_en: string;
  certainty: 'high' | 'medium' | 'low';
  facts: Map<Field, Verified[]>;
  title_qid: string;
  gender: 'male' | 'female';
  label_ar: string | null;
}

export const slugify = (s: string) =>
  normalizeForQuote(s)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);

const RANK = { high: 3, medium: 2, low: 1 } as const;

/** One value per fact, or a conflict. */
function single(vs: Verified[] | undefined): { value: string | null; conflict: string | null } {
  if (!vs?.length) return { value: null, conflict: null };
  const values = [...new Set(vs.map((v) => v.claim.value.trim()))];
  if (values.length > 1) return { value: null, conflict: `verified values disagree: ${values.join(' / ')}` };
  return { value: values[0] ?? null, conflict: null };
}

export function draftRecord(
  piece: Piece,
  subject: Subject,
  verified: Verified[],
  existingIds: Set<string>,
  wd: { title_qid: string | null; gender: 'male' | 'female' | null; label_ar: string | null },
): { draft: Draft } | { left: Rejected } {
  const facts = new Map<Field, Verified[]>();
  for (const v of verified) facts.set(v.claim.field, [...(facts.get(v.claim.field) ?? []), v]);
  const left = (reason: string): { left: Rejected } => ({ left: { claim: null, subject: subject.key, stage: 'code', reason } });
  const name = single(facts.get('name'));
  const rs = single(facts.get('reign.start'));
  const re = single(facts.get('reign.end'));
  const born = single(facts.get('born'));
  const died = single(facts.get('died'));
  for (const [f, x] of [['name', name], ['reign.start', rs], ['reign.end', re], ['born', born], ['died', died]] as const)
    if (x.conflict) return { left: { claim: null, subject: subject.key, stage: 'conflict', reason: `${f}: ${x.conflict}` } };
  if (!name.value) return left('no verified name');
  if (!rs.value || !re.value) return left('no verified reign start and end');
  const start = Number(rs.value);
  const end = Number(re.value);
  if (start > end) return left(`reign runs backwards (${start}-${end})`);
  if (end < piece.start || start > piece.end) return left(`reign ${start}-${end} outside the piece (${piece.start}-${piece.end})`);
  if (!wd.title_qid) return left(`no Wikidata item for the office "${piece.office}" (a reign needs one)`);
  if (!wd.gender) return left('sex or gender not stated in Wikidata (the record needs it; never guessed)');
  let id = slugify(name.value);
  if (!id) return left('name has no Latin letters for an id');
  if (existingIds.has(id)) id = `${id}-${slugify(piece.polity_id.split('-')[0] ?? 'x')}`;
  if (existingIds.has(id)) return left(`id ${id} already in the atlas`);
  existingIds.add(id);
  const office = piece.office.charAt(0).toUpperCase() + piece.office.slice(1);
  const sentence = (facts.get('summary') ?? [])[0]?.claim.value.trim();
  const summary_en = [`${office} of the ${piece.polity_name}, ${start}–${end}.`, sentence ? (/[.!?]$/.test(sentence) ? sentence : `${sentence}.`) : ''].filter(Boolean).join(' ');
  const all = [...facts.values()].flat();
  const certainty = all.reduce<'high' | 'medium' | 'low'>((m, v) => (RANK[v.certainty] < RANK[m] ? v.certainty : m), 'high');
  if (sentence) facts.set('summary', (facts.get('summary') ?? []).slice(0, 1));
  return {
    draft: {
      subject,
      id,
      name_en: name.value,
      reign: { start, end },
      born: born.value ? Number(born.value) : null,
      died: died.value ? Number(died.value) : null,
      summary_en,
      certainty,
      facts,
      title_qid: wd.title_qid,
      gender: wd.gender,
      label_ar: wd.label_ar,
    },
  };
}

/** A sources.json record per cited page (Wikidata pages cite the existing "wikidata" source). */
export function sourceIdFor(url: string): string {
  if (registrableDomain(url, tiers) === 'wikidata.org') return 'wikidata';
  const site = registrableDomain(url, tiers).replace(/[^a-z0-9]+/g, '-');
  return `web-${site}-${createHash('sha256').update(url).digest('hex').slice(0, 8)}`;
}

export function sourceRecord(url: string, firstLine: string, today: string): Row {
  return {
    id: sourceIdFor(url),
    kind: 'web',
    title: firstLine.slice(0, 160) || new URL(url).pathname,
    authors: [],
    year: null,
    publisher: new URL(url).hostname.replace(/^www\./, ''),
    url,
    doi: null,
    license: null,
    version: null,
    accessed: Number(today.slice(0, 4)),
    created_by: 'agent',
    agent_model: MODEL,
    verified_by: null,
    review_status: 'agent_verified',
    updated_at: today,
  };
}

export function buildRecords(
  piece: Piece,
  d: Draft,
  ar: { name_ar: string; summary_ar: string },
  runId: string,
  today: string,
): { figure: Row; evidence: Evidence[] } {
  const evidence: Evidence[] = [];
  const valueOf: Record<string, string> = {
    name: d.name_en,
    'reign.start': String(d.reign.start),
    'reign.end': String(d.reign.end),
    ...(d.born !== null ? { born: String(d.born) } : {}),
    ...(d.died !== null ? { died: String(d.died) } : {}),
  };
  for (const [field, vs] of d.facts) {
    const value = field === 'summary' ? (vs[0]?.claim.value.trim().replace(/([^.!?])$/, '$1.') ?? '') : valueOf[field];
    if (!value) continue;
    // Merge the sources of every verified claim with this value (one entry per fact).
    const seen = new Set<string>();
    const sources: EvidenceSource[] = [];
    for (const v of vs)
      for (const s of v.sources) {
        const k = `${s.url}\u0000${s.quote}`;
        if (seen.has(k)) continue;
        seen.add(k);
        sources.push({ ...s, source_id: sourceIdFor(s.url) });
      }
    const certainty = vs.reduce<'high' | 'medium' | 'low'>((m, v) => (RANK[v.certainty] < RANK[m] ? v.certainty : m), 'high');
    evidence.push({
      id: `ev-${d.id}-${field.replace('.', '-')}`,
      record: `figures/${d.id}`,
      field,
      value,
      sources,
      source_ids: [...new Set(sources.map((s) => s.source_id))],
      verdict: 'confirmed',
      certainty,
      conflict: null,
      verifier_note: vs.map((v) => v.note).filter(Boolean).join(' | ') || null,
      run_id: runId,
      agent_model: MODEL,
      updated_at: today,
    });
  }
  const sourceIds = [...new Set(evidence.flatMap((e) => e.source_ids))];
  const figure: Row = {
    id: d.id,
    name: { en: d.name_en, ar: ar.name_ar, ar_reviewed: false },
    kind: 'ruler',
    is_companion: false,
    roles: [slugify(piece.office)],
    gender: d.gender,
    born: d.born !== null ? { year: d.born } : null,
    died: d.died !== null ? { year: d.died } : null,
    dating: 'historical',
    polity_ids: [piece.polity_id],
    reigns: [{ polity_id: piece.polity_id, valid: { start: d.reign.start, end: d.reign.end }, title_qid: d.title_qid }],
    // Islamic focus: from the atlas's own Muslim-rule data (data/muslim_rule.json), not guessed.
    tags: piece.muslim_ruled ? ['islam'] : [],
    image_id: null,
    religious: false,
    wikidata_qid: d.subject.wikidata_qid,
    openiti_id: null,
    sitelinks: null,
    summary: { en: d.summary_en, ar: ar.summary_ar, ar_reviewed: false },
    body: null,
    created_by: 'agent',
    agent_model: MODEL,
    verified_by: null,
    review_status: 'agent_verified',
    updated_at: today,
    certainty: d.certainty,
    source_ids: sourceIds,
  };
  return { figure, evidence };
}
