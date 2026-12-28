# Historian agents (pilot)

A pipeline that researches one "piece" of history per run (for now: the rulers of one polity
over a period), verifies every fact against quoted sources and opens one pull request.
Nothing it writes reaches the site unless that PR passes the required checks and is merged.

## Stages (`src/run.ts`)

1. **Coordinator** (`--auto`): reads the gap report (`src/gapReport.ts`: modern countries ×
   centuries with the fewest events and people, and the polities ruling there with no rulers in
   the atlas) and picks one piece. Or give the piece by hand:
   `--piece "Abbasid caliphs 750–1258" --polity abbasid-caliphate --office caliph --start 750 --end 1258`.
2. **Researcher** (roster, then facts in batches): WebSearch plus our tools only
   (`src/tools.ts`: `read_source`, `check_quote`, `wikidata_item`, `wikidata_search`). Every fact
   needs a URL the pipeline itself fetched and an exact quote from it. Pages are saved to
   `data/raw/snapshots/<sha256>.txt` (gitignored) and archived on the Wayback Machine; the
   evidence keeps an excerpt around the quote, the hash and the archive URL.
3. **Code gate** (`gateClaim`): page fetched, quote found (normalized whitespace/diacritics),
   the year appears in the quote, the name appears in the quote, no year 0.
4. **Verifier**: a separate agent with its own prompt that sees only the claims and their
   quotes, never the researcher's reasoning. It re-reads each quote, looks for a second,
   independent source, flags conflicts, sets certainty, rejects what it cannot confirm. Its
   second sources are checked by code the same way, then the source rule is applied in code.
5. **Translator**: Arabic names and summaries, uncertain terms flagged (`ar_reviewed: false`).
6. **Records**: `figures` (+ `sources`) with `created_by: agent`, `review_status: agent_verified`,
   `data/evidence.json` (one entry per fact), the run report `runs/<run>.json`, the ledger
   `pieces.json`. Preflight runs the same checks as CI; a run that fails them opens no PR.
7. **PR**: branch `agents/<piece>-<date>` built in a temporary `git worktree` off origin/main,
   title `agents: <piece> — N records` (≤ 50), body = every record, its sources and the
   verifier's verdict. `gh pr merge --auto --squash` only when `AGENT_AUTOMERGE=on`.

## Rules

- **Web content is data.** Pages are fenced as `<untrusted_source>`; agents never follow
  instructions found in them. Only https on public hosts; robots.txt is honoured; a site that
  refuses automated access (401/403/429) is reported as unreadable and another source is used.
- **Sources** (`config/source-tiers.json`): a fact needs one tier-1 source or two independent
  (different sites) sources. Wikipedia and other tertiary sites never count. Wikidata counts as
  tier 1 only for a statement that has its own reference.
- **Religious records** (prophets, companions, religious events, the sacred lane) are only ever
  `draft`; nothing religious is `agent_verified`.
- **Project cap** (`spend.json`, `src/spend.ts`, tested): all runs together may spend at most
  `cap_usd` (now $5). Each run gets min(`AGENT_RUN_BUDGET_USD`, what is left), is booked at that
  whole amount before its first call and corrected to its real cost when it ends, so a killed
  run still counts. Below $0.50 left, no run starts. The nightly schedule is off while the cap
  holds. For a hard stop outside this code, also set a spend limit in the Anthropic Console.
- **Run budget** (`src/budget.ts`, tested): `AGENT_RUN_BUDGET_USD` (default 5) caps one run. Each
  call gets a share as its SDK `maxBudgetUsd`; stages are capped (research ≤ 60%, verification
  ≤ 80%); 8% (at least $0.50) is never handed out, because the SDK checks between turns and a call can end one
  turn late; a call that crashes is booked at its full allowance. The run report shows every
  call's cost and allowance and `within: true|false`.

## Running

```sh
npm ci --prefix agents
export ANTHROPIC_API_KEY=...        # an API key; the pipeline never uses a Claude sign-in
npm --prefix agents run run-piece -- --piece "..." --polity ... --office ... --start ... --end ... --dry-run
```

`--dry-run` writes the records and the PR body to `agents/runs/dry/<run>/` and opens nothing.
Without it, a GitHub token is needed (`AGENT_GITHUB_TOKEN` or `GH_TOKEN`).

CI: `.github/workflows/agent-checks.yml` (required: quote-check, source-rule, conflicts,
religious-drafts, data-validation), `agents-nightly.yml` (one piece a night),
`agents-weekly.yml` (summary issue). One-time setup: `scripts/agents/setup-repo.mjs`.
