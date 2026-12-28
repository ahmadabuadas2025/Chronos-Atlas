/**
 * One run of the Historian pipeline = one piece = at most one PR.
 *
 *   npm --prefix agents run run-piece -- --piece "Abbasid caliphs 750-1258" \
 *       --polity abbasid-caliphate --office caliph --start 750 --end 1258 [--dry-run]
 *   npm --prefix agents run run-piece -- --auto            # the coordinator picks the piece
 *
 * Coordinator → researcher (roster, then facts in batches) → code gate → verifier (blind to
 * the researcher) → source rule → Wikidata (office, sex) → translator → records + evidence →
 * the same checks CI runs → branch + PR (auto-merge only with AGENT_AUTOMERGE=on).
 * Spending stops at AGENT_RUN_BUDGET_USD (default 5) across all agents.
 */
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { runAgentChecks } from '../../lib/agents/checks.ts';
import { tierOf, registrableDomain, type Evidence } from '../../lib/agents/evidence.ts';
import { validateDataset } from '../../lib/data/validate.ts';
import type { TableName } from '../../lib/data/schema.ts';
import { buildRecords, draftRecord, slugify, sourceIdFor, sourceRecord, type Draft } from './assemble.ts';
import { Budget } from './budget.ts';
import { AGENTS_DIR, MAX_RECORDS, MODEL, REPO, RUNS, runBudgetUsd, SNAPSHOTS, tiers } from './config.ts';
import { gapReport } from './gapReport.ts';
import { commitOnBranch, enableAutoMerge, openPr, token, writeDryRun } from './github.ts';
import { snapshot, snapshotsTaken } from './snapshot.ts';
import { reserveRun, settleRun } from './spend.ts';
import {
  coordinate,
  evidenceSource,
  gateClaim,
  researchFacts,
  researchRoster,
  settle,
  translate,
  verify,
  type Claim,
  type Piece,
  type Rejected,
  type Subject,
  type Verified,
} from './stages.ts';
import { wikidataItem } from './wikidata.ts';

type Row = Record<string, unknown> & { id: string };
const log = (...a: unknown[]) => console.log(new Date().toISOString().slice(11, 19), ...a);

const { values: args } = parseArgs({
  options: {
    piece: { type: 'string' },
    polity: { type: 'string' },
    office: { type: 'string' },
    start: { type: 'string' },
    end: { type: 'string' },
    auto: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
    'max-subjects': { type: 'string' },
    /** Verify the claims an earlier run researched but could not verify (no new research). */
    resume: { type: 'string' },
  },
});

const today = new Date().toISOString().slice(0, 10);
const runId = `${today}-${randomBytes(3).toString('hex')}`;
const ALL_TABLES = ['sources', 'polities', 'border_snapshots', 'events', 'figures', 'documents', 'images', 'stats', 'country_periods', 'historical_capitals', 'era_bands', 'muslim_rule', 'focus_places', 'sacred_sequence', 'stories'];

/** The data on origin/main: what the PR's branch starts from (never the local working copy). */
function baseTables(): Record<string, Row[]> {
  execFileSync('git', ['fetch', 'origin', 'main'], { cwd: REPO, stdio: 'ignore' });
  const show = (p: string) => execFileSync('git', ['show', `origin/main:${p}`], { cwd: REPO, encoding: 'utf8', maxBuffer: 1 << 30 });
  const t = Object.fromEntries(ALL_TABLES.map((n) => [n, JSON.parse(show(`data/${n}.json`)) as Row[]]));
  let ev: Row[] = [];
  try {
    ev = JSON.parse(show('data/evidence.json')) as Row[];
  } catch {
    /* first run: no evidence file on main yet */
  }
  return { ...t, evidence: ev };
}

type Done = { id: string; title: string; run_id: string; pr: string | null; records: number };

/**
 * Pieces already run: agents/pieces.json on main (merged PRs) plus pieces whose branch
 * agents/<piece>-<date> is still on the remote (a PR not merged yet).
 */
function ledger(): Done[] {
  let merged: Done[] = [];
  try {
    merged = JSON.parse(execFileSync('git', ['show', 'origin/main:agents/pieces.json'], { cwd: REPO, encoding: 'utf8' }));
  } catch {
    const p = join(AGENTS_DIR, 'pieces.json');
    merged = existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : [];
  }
  let open: Done[] = [];
  try {
    const heads = execFileSync('git', ['ls-remote', '--heads', 'origin', 'agents/*'], { cwd: REPO, encoding: 'utf8' });
    open = heads
      .split(/\r?\n/)
      .map((l) => /refs\/heads\/agents\/(.+)-\d{4}-\d{2}-\d{2}$/.exec(l.trim())?.[1])
      .filter((id): id is string => !!id && !merged.some((m) => m.id === id))
      .map((id) => ({ id, title: id, run_id: '', pr: 'open branch', records: 0 }));
  } catch {
    /* no remote: merged list only */
  }
  return [...merged, ...open];
}

async function main() {
  if (!process.env.ANTHROPIC_API_KEY)
    throw new Error('ANTHROPIC_API_KEY is not set. The pipeline bills an API key only (never a Claude Code or claude.ai sign-in).');
  const dry = args['dry-run'];
  if (!dry && !token()) throw new Error('No GitHub token (AGENT_GITHUB_TOKEN). Use --dry-run to run without opening a PR.');
  // A resumed run only verifies and translates, so a smaller budget is worth starting.
  const budget = new Budget(reserveRun(runId, runBudgetUsd(), undefined, args.resume ? 0.2 : undefined));
  process.on('exit', () => settleRun(runId, budget.used + budget.inFlight, `ended (exit); calls: ${budget.log.length}`));
  const base = baseTables();
  const done = ledger();
  log(`run ${runId}, model ${MODEL}, budget $${budget.total}`);

  // 1. Piece.
  let piece: Piece;
  const muslim = new Set((base.muslim_rule ?? []).map((m) => String(m.polity_id)));
  type Earlier = { piece: Piece; roster: string[]; rejected: Rejected[] };
  const earlier: Earlier | null = args.resume
    ? JSON.parse(readFileSync(join(RUNS, `${args.resume.replace(/[^A-Za-z0-9-]/g, '')}.json`), 'utf8'))
    : null;
  if (earlier) {
    piece = earlier.piece;
    log(`resuming ${args.resume}: ${piece.title}`);
  } else if (args.auto) {
    const gaps = gapReport(base, done.map((d) => d.id));
    const r = await coordinate(gaps.markdown, done.map((d) => d.title), budget);
    if (!r.output) throw new Error(`coordinator failed: ${r.error}`);
    const c = gaps.candidates.find((x) => x.polity_id === r.output!.polity_id);
    if (!c) throw new Error(`coordinator chose ${r.output.polity_id}, which is not a candidate`);
    piece = { id: slugify(r.output.title), title: r.output.title, kind: 'rulers', polity_id: c.polity_id, polity_name: c.polity_name, start: Math.max(c.start, r.output.start), end: Math.min(c.end, r.output.end), office: r.output.office.toLowerCase(), muslim_ruled: c.muslim_ruled };
    log(`coordinator: ${piece.title} (${r.output.rationale})`);
  } else {
    const polity = base.polities?.find((p) => p.id === args.polity);
    if (!args.piece || !polity || !args.office || !args.start || !args.end) throw new Error('give --piece, --polity (an id in data/polities.json), --office, --start and --end, or --auto');
    piece = { id: slugify(args.piece), title: args.piece, kind: 'rulers', polity_id: polity.id, polity_name: (polity.name as { en: string }).en, start: Number(args.start), end: Number(args.end), office: args.office.toLowerCase(), muslim_ruled: muslim.has(polity.id) };
  }
  if (done.some((d) => d.id === piece.id)) throw new Error(`piece ${piece.id} was already run (${done.find((d) => d.id === piece.id)?.pr ?? 'no PR'})`);

  const rejected: Rejected[] = [];
  const conflicts: Rejected[] = [];

  // 2. Roster (a resumed run takes the earlier run's people and unverified claims).
  let subjects: Subject[] = [];
  const claims: Claim[] = [];
  const researched: Subject[] = [];
  if (earlier) {
    const todo = earlier.rejected.filter((r) => r.stage === 'verifier').flatMap((r) => (r.claim ? [r.claim] : []));
    const qid = (key: string) =>
      todo.map((c) => (c.subject === key ? /Special:EntityData.(Q[0-9]+)[.]json$/.exec(c.url)?.[1] : undefined)).find(Boolean) ?? null;
    subjects = earlier.roster.map((n) => ({ key: slugify(n), name_en: n, wikidata_qid: qid(slugify(n)) }));
    researched.push(...subjects.filter((s) => todo.some((c) => c.subject === s.key)));
    claims.push(...todo);
    // The code gate accepts only pages this run fetched: fetch them again (no model call).
    for (const url of new Set(todo.map((c) => c.url))) {
      const q = /Special:EntityData.(Q[0-9]+)[.]json$/.exec(url)?.[1];
      try {
        if (q) await wikidataItem(q);
        else await snapshot(url);
      } catch (e) {
        log(`could not fetch ${url} again: ${(e as Error).message}`);
      }
    }
    log(`${claims.length} unverified claims from ${args.resume}, ${researched.length} people`);
  } else {
  const known = (base.figures ?? []).filter((f) => (f.reigns as { polity_id: string }[]).some((r) => r.polity_id === piece.polity_id)).map((f) => (f.name as { en: string }).en);
  const roster = await researchRoster(piece, known, budget);
  if (!roster.output) throw new Error(`researcher (roster) failed: ${roster.error}`);
  const keys = new Set<string>();
  const cap = Math.min(MAX_RECORDS, Number(args['max-subjects'] ?? MAX_RECORDS));
  subjects = roster.output.subjects
    .map((s) => ({ key: slugify(s.name_en), name_en: s.name_en, wikidata_qid: s.wikidata_qid && /^Q\d+$/.test(s.wikidata_qid) ? s.wikidata_qid : null }))
    .filter((s) => s.key && !keys.has(s.key) && keys.add(s.key))
    .slice(0, cap);
  log(`roster: ${subjects.length} people ($${budget.used.toFixed(2)} so far)`);

  // 3. Facts, in batches, until half the budget is spent (verification costs as much).
  const BATCH = 5;
  budget.phase(0.5);
  for (let i = 0; i < subjects.length; i += BATCH) {
    const share = budget.splitShare(Math.ceil((subjects.length - i) / BATCH), 0.12);
    if (!budget.canSpend(share)) {
      log(`research stopped at the stage cap ($${budget.used.toFixed(2)} of $${budget.total}): ${subjects.length - i} people not researched`);
      break;
    }
    const batch = subjects.slice(i, i + BATCH);
    const r = await researchFacts(piece, batch, budget, share);
    if (!r.output) {
      log(`researcher batch ${i / BATCH + 1} failed: ${r.error}`);
      if (r.error === 'budget exhausted' || r.error === 'error_max_budget_usd') break;
      continue;
    }
    researched.push(...batch);
    for (const s of r.output.subjects) {
      const subject = batch.find((b) => b.key === s.key);
      if (!subject) continue;
      s.claims.forEach((c, k) => claims.push({ ...c, id: `${subject.key}#${k}`, subject: subject.key }));
    }
    log(`researched ${researched.length}/${subjects.length} people, ${claims.length} claims ($${budget.used.toFixed(2)})`);
  }
  }

  // 4. Code gate: fetched page, quote on it, value in the quote.
  const passed: { claim: Claim; first: NonNullable<Awaited<ReturnType<typeof evidenceSource>>> }[] = [];
  for (const c of claims) {
    const why = await gateClaim(c);
    const first = why ? null : await evidenceSource(c, 'researcher');
    if (why || !first) rejected.push({ claim: c, subject: c.subject, stage: 'code', reason: why ?? 'quote not found' });
    else passed.push({ claim: c, first });
  }
  log(`code gate: ${passed.length} passed, ${rejected.length} rejected`);

  // 5. Verifier, blind to the researcher, in batches, until 80% (the rest: translator, reserve).
  const verified: Verified[] = [];
  const names = new Map(subjects.map((s) => [s.key, s.name_en]));
  // Small batches: the verifier answers only at the end, so a batch that hits its allowance
  // loses every verdict in it (the pilot lost 18 claims that way).
  const VBATCH = 6;
  budget.phase(0.85);
  for (let i = 0; i < passed.length; i += VBATCH) {
    const vshare = budget.splitShare(Math.ceil((passed.length - i) / VBATCH), 0.1);
    if (!budget.canSpend(vshare)) {
      passed.slice(i).forEach((p) => rejected.push({ claim: p.claim, subject: p.claim.subject, stage: 'verifier', reason: 'not verified: run budget reached' }));
      break;
    }
    const batch = passed.slice(i, i + VBATCH);
    const r = await verify(batch.map((p) => ({ ...p.claim, subject_name: names.get(p.claim.subject) ?? p.claim.subject, excerpt: p.first.excerpt })), budget, vshare);
    for (const p of batch) {
      const v = r.output?.verdicts.find((x) => x.claim_id === p.claim.id);
      const { snapshot: _s, ...first } = p.first;
      const out = await settle(p.claim, first, v ?? (r.output ? undefined : { claim_id: p.claim.id, verdict: 'rejected', certainty: 'low', reason: `verifier failed: ${r.error}`, second_source: null, conflict_note: null }));
      if ('ok' in out) verified.push(out.ok);
      else if ('conflict' in out) conflicts.push(out.conflict);
      else rejected.push(out.rejected);
    }
    log(`verified ${Math.min(i + VBATCH, passed.length)}/${passed.length} claims: ${verified.length} confirmed ($${budget.used.toFixed(2)})`);
  }

  // 6. Records (Wikidata: the office's item and sex, both read from the person's own item).
  const existing = new Set((base.figures ?? []).map((f) => f.id));
  const drafts: Draft[] = [];
  for (const s of researched) {
    const mine = verified.filter((v) => v.claim.subject === s.key);
    if (!mine.length) continue;
    let wd: { title_qid: string | null; gender: 'male' | 'female' | null; label_ar: string | null } = { title_qid: null, gender: null, label_ar: null };
    if (s.wikidata_qid)
      try {
        const w = await wikidataItem(s.wikidata_qid);
        const word = piece.polity_name.split(/\s+/)[0]?.toLowerCase() ?? '';
        const offices = w.positions.filter((p) => p.label.toLowerCase().includes(piece.office));
        const title = offices.find((p) => p.label.toLowerCase().includes(word)) ?? offices[0];
        wd = { title_qid: title?.qid ?? null, gender: w.gender, label_ar: w.label_ar };
      } catch (e) {
        log(`wikidata ${s.wikidata_qid}: ${(e as Error).message}`);
      }
    const r = draftRecord(piece, s, mine, existing, wd);
    if ('draft' in r) drafts.push(r.draft);
    else (r.left.stage === 'conflict' ? conflicts : rejected).push(r.left);
  }
  log(`${drafts.length} records drafted`);

  // 7. Arabic drafts.
  const ar = new Map<string, { name_ar: string; summary_ar: string; uncertain: { term: string; note: string }[] }>();
  if (drafts.length) {
    budget.phase(1);
    const t = await translate(drafts.map((d) => ({ key: d.subject.key, name_en: d.name_en, summary_en: d.summary_en, wikidata_label_ar: d.label_ar })), budget, budget.splitShare(1, 0.15));
    for (const i of t.output?.items ?? []) if (/[؀-ۿ]/.test(i.name_ar) && /[؀-ۿ]/.test(i.summary_ar)) ar.set(i.key, { name_ar: i.name_ar.trim(), summary_ar: i.summary_ar.trim(), uncertain: i.uncertain_terms });
    if (!t.output) log(`translator failed: ${t.error}`);
  }

  // 8. Records, sources, evidence; archive links (wait at most 3 minutes for the Wayback Machine).
  const figures: Row[] = [];
  const evidence: Evidence[] = [];
  for (const d of drafts) {
    const a = ar.get(d.subject.key);
    if (!a) {
      rejected.push({ claim: null, subject: d.subject.key, stage: 'code', reason: 'no Arabic draft' });
      continue;
    }
    const b = buildRecords(piece, d, a, runId, today);
    figures.push(b.figure);
    evidence.push(...b.evidence);
  }
  const archives = new Map<string, string | null>();
  const deadline = new Promise<void>((r) => setTimeout(r, 180_000));
  await Promise.race([
    Promise.all([...snapshotsTaken().entries()].map(async ([url, p]) => archives.set(url, await (await p.catch(() => null))?.archive ?? null))),
    deadline,
  ]);
  for (const e of evidence) for (const s of e.sources) s.archive_url = archives.get(s.url) ?? null;
  const sourceRows = new Map<string, Row>();
  const baseSources = new Set((base.sources ?? []).map((s) => s.id));
  for (const e of evidence)
    for (const s of e.sources) {
      const id = sourceIdFor(s.url);
      if (baseSources.has(id) || sourceRows.has(id)) continue;
      const snap = await snapshotsTaken().get(s.url)?.catch(() => null);
      sourceRows.set(id, sourceRecord(s.url, snap?.text.split('\n').find((l) => l.trim().length > 8)?.trim() ?? '', today));
    }

  // 9. The same checks CI runs, before anything is pushed.
  const merged: Record<string, Row[]> = {
    ...base,
    figures: [...(base.figures ?? []), ...figures],
    sources: [...(base.sources ?? []), ...sourceRows.values()],
  };
  const allEvidence = [...(base.evidence ?? []), ...evidence];
  const data = validateDataset(Object.fromEntries(ALL_TABLES.map((n) => [n, merged[n]])) as Record<TableName, unknown>);
  const baseMap = new Map<string, string>();
  for (const t of ['events', 'figures', 'documents', 'sacred_sequence']) for (const r of base[t] ?? []) baseMap.set(`${t}/${r.id}`, JSON.stringify(r));
  const checks = runAgentChecks({
    tables: merged,
    evidence: allEvidence,
    tiers,
    base: baseMap,
    agentPr: true,
    readSnapshot: (sha) => {
      const p = join(SNAPSHOTS, `${sha}.txt`);
      if (!existsSync(p)) return null;
      const text = readFileSync(p, 'utf8');
      return { text, sha256: createHash('sha256').update(text, 'utf8').digest('hex') };
    },
  });
  const preflight = { data_errors: data.errors, evidence_schema: checks.schema, findings: checks.findings };
  const clean = !data.errors.length && !checks.schema.length && !checks.findings.length;

  // 10. Report, PR.
  const report = {
    run_id: runId,
    piece,
    model: MODEL,
    started: today,
    budget: { total: budget.total, used: Math.round(budget.used * 100) / 100, within: budget.used <= budget.total, log: budget.log },
    roster: subjects.map((s) => s.name_en),
    researched: researched.map((s) => s.key),
    claims: claims.length,
    records: figures.map((f) => f.id),
    rejected,
    conflicts,
    arabic_uncertain: Object.fromEntries(drafts.filter((d) => ar.has(d.subject.key)).map((d) => [d.id, ar.get(d.subject.key)!.uncertain])),
    preflight,
    pr: null as string | null,
  };
  const title = `agents: ${piece.title} — ${figures.length} records`;
  const body = prBody(piece, figures, evidence, report);
  mkdirSync(RUNS, { recursive: true });
  const json = (x: unknown) => `${JSON.stringify(x, null, 2)}\n`;
  if (!figures.length || !clean) {
    writeFileSync(join(RUNS, `${runId}.json`), json(report));
    writeFileSync(join(RUNS, `${runId}.md`), body);
    log(!figures.length ? 'no records survived; no PR' : `preflight failed (${data.errors.length + checks.schema.length + checks.findings.length} problems); no PR`);
    log(`report: agents/runs/${runId}.json`);
    process.exitCode = 1;
    return;
  }
  const files: Record<string, string> = {
    'data/figures.json': json(merged.figures),
    'data/sources.json': json(merged.sources),
    'data/evidence.json': json(allEvidence),
    [`agents/runs/${runId}.json`]: json(report),
    'agents/pieces.json': json([...done, { id: piece.id, title: piece.title, run_id: runId, pr: null, records: figures.length }]),
  };
  if (dry) {
    const dir = join(RUNS, 'dry', runId);
    writeDryRun(dir, { ...files, 'PR.md': `# ${title}\n\n${body}` });
    log(`dry run: files and PR text in ${dir}`);
    return;
  }
  const branch = `agents/${piece.id}-${today}`;
  commitOnBranch(branch, files, `${title}\n\nRun ${runId}; evidence in data/evidence.json.`, (dir) => {
    execFileSync(process.execPath, ['scripts/i18n.mjs'], { cwd: dir, stdio: 'ignore' });
    return ['docs/arabic-review.md', 'messages/ar.json', 'messages/ar.strings.json'];
  });
  const pr = await openPr(branch, title, body);
  log(`PR ${pr.url}`);
  log(enableAutoMerge(pr.url));
  report.pr = pr.url;
  writeFileSync(join(RUNS, `${runId}.json`), json(report));
}

function prBody(piece: Piece, figures: Row[], evidence: Evidence[], report: { budget: { used: number; total: number }; rejected: Rejected[]; conflicts: Rejected[]; arabic_uncertain: Record<string, { term: string; note: string }[]>; preflight: { data_errors: string[]; evidence_schema: string[]; findings: { rule: string; where: string; message: string }[] }; run_id: string }): string {
  const tierTag = (s: Evidence['sources'][number]) => `tier ${tierOf(s, tiers)}`;
  const lines: string[] = [
    `Piece: **${piece.title}** (${piece.office}s of \`${piece.polity_id}\`, ${piece.start}–${piece.end}). Run \`${report.run_id}\`, model \`${MODEL}\`, cost about $${report.budget.used.toFixed(2)} of $${report.budget.total}.`,
    '',
    'Every record is `created_by: agent`, `review_status: agent_verified` (shown with an "AI-verified" badge; `HIDE_AGENT_RECORDS=1` hides them). Arabic is a draft (`ar_reviewed: false`). Full page snapshots stay in `data/raw/snapshots/` on the machine that ran this; each fact keeps an excerpt, the page hash and a Wayback copy where saving worked.',
    '',
    `## Records (${figures.length})`,
    '',
  ];
  for (const f of figures) {
    const n = f.name as { en: string; ar: string };
    const r = (f.reigns as { valid: { start: number; end: number } }[])[0];
    lines.push(`### ${n.en} · ${n.ar} — \`${f.id}\``, `Reign ${r?.valid.start}–${r?.valid.end}; born ${(f.born as { year: number } | null)?.year ?? '—'}, died ${(f.died as { year: number } | null)?.year ?? '—'}; certainty **${String(f.certainty)}**; Wikidata ${String(f.wikidata_qid ?? '—')}.`, '', '| Fact | Value | Sources | Verifier |', '| --- | --- | --- | --- |');
    for (const e of evidence.filter((x) => x.record === `figures/${f.id}`))
      lines.push(
        `| ${e.field} | ${e.value.replace(/\|/g, '\\|')} | ${e.sources.map((s) => `[${registrableDomain(s.url, tiers)}](${s.url}) (${tierTag(s)}${s.archive_url ? `, [archived](${s.archive_url})` : ''}; ${s.found_by})`).join('<br>')} | ${e.verdict}, ${e.certainty}${e.verifier_note ? `: ${e.verifier_note.replace(/\|/g, '\\|').replace(/\n/g, ' ').slice(0, 220)}` : ''} |`,
      );
    const u = report.arabic_uncertain[f.id] ?? [];
    if (u.length) lines.push('', `Arabic to check: ${u.map((x) => `**${x.term}** (${x.note})`).join('; ')}`);
    lines.push('');
  }
  const left = (xs: Rejected[]) => xs.map((x) => `- ${x.subject}${x.claim ? ` — ${x.claim.field} = ${x.claim.value} (${x.claim.url})` : ''}: ${x.reason}`);
  lines.push(`## Left out: conflicts (${report.conflicts.length})`, '', ...(left(report.conflicts).length ? left(report.conflicts) : ['None.']), '');
  lines.push(`## Left out: rejected (${report.rejected.length})`, '', '<details><summary>List</summary>', '', ...(left(report.rejected).length ? left(report.rejected) : ['None.']), '', '</details>', '');
  const p = report.preflight;
  lines.push('## Checks run before pushing', '', `Data validation: ${p.data_errors.length ? p.data_errors.join('; ') : 'passed'}. Evidence: ${p.evidence_schema.length || p.findings.length ? [...p.evidence_schema, ...p.findings.map((f) => `${f.rule} ${f.where}: ${f.message}`)].join('; ') : 'quote-check, source-rule, conflicts and religious passed'}.`, '', 'Required CI checks: quote-check, source-rule, conflicts, religious-drafts, data-validation (`.github/workflows/agent-checks.yml`).', '', '\u{1F916} Generated with [Claude Code](https://claude.com/claude-code)');
  return lines.join('\n');
}

main().catch((e: unknown) => {
  console.error((e as Error).message);
  process.exitCode = 1;
});
