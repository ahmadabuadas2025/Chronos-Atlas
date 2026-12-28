// @ts-check
/**
 * Weekly Historian-agents summary → one GitHub issue (label agents). Reads the last 7 days:
 * agents/* pull requests (opened, merged, closed), their run reports (agents/runs/<run>.json in
 * the PR's files: records, rejected claims, conflicts, spend), failed check runs on their head
 * commits, and issues labelled error-report. Needs GITHUB_TOKEN and GITHUB_REPOSITORY.
 * `--dry` prints the issue instead of filing it.
 */
const token = process.env.GITHUB_TOKEN;
const repo = process.env.GITHUB_REPOSITORY;
const dry = process.argv.includes('--dry');
if (!token || !repo) throw new Error('GITHUB_TOKEN and GITHUB_REPOSITORY are required');

const api = async (path, init = {}) => {
  const r = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      ...(init.body ? { 'content-type': 'application/json' } : {}),
    },
  });
  if (!r.ok) throw new Error(`${init.method ?? 'GET'} ${path}: HTTP ${r.status}`);
  return r.json();
};

const since = new Date(Date.now() - 7 * 864e5);
const day = (d) => d.toISOString().slice(0, 10);
const recent = (s) => !!s && new Date(s) >= since;

const pulls = (
  await api(`/repos/${repo}/pulls?state=all&per_page=100&sort=updated&direction=desc`)
).filter((p) => p.head.ref.startsWith('agents/') && (recent(p.created_at) || recent(p.closed_at)));

let added = 0;
let rejected = 0;
let conflicts = 0;
let spend = 0;
const rows = [];
const failedChecks = [];
for (const p of pulls) {
  const files = await api(`/repos/${repo}/pulls/${p.number}/files?per_page=100`);
  const rep = files.find((f) => /^agents\/runs\/[^/]+\.json$/.test(f.filename));
  let r = null;
  if (rep) {
    const raw = await fetch(rep.raw_url, { headers: { authorization: `Bearer ${token}` } });
    if (raw.ok) r = await raw.json();
  }
  const state = p.merged_at ? 'merged' : p.state === 'closed' ? 'closed' : 'open';
  const n = r?.records?.length ?? 0;
  if (state === 'merged') added += n;
  rejected += r?.rejected?.length ?? 0;
  conflicts += r?.conflicts?.length ?? 0;
  spend += r?.budget?.used ?? 0;
  const checks = await api(`/repos/${repo}/commits/${p.head.sha}/check-runs?per_page=100`);
  const failed = checks.check_runs.filter((c) => c.conclusion === 'failure').map((c) => c.name);
  for (const f of failed) failedChecks.push(`#${p.number} ${f}`);
  rows.push(
    `| #${p.number} | ${state} | ${n} | ${r?.rejected?.length ?? '?'} | ${r?.conflicts?.length ?? '?'} | ${failed.join(', ') || 'none'} |`,
  );
}

const reports = (
  await api(
    `/repos/${repo}/issues?labels=error-report&state=all&since=${since.toISOString()}&per_page=100`,
  )
).filter((i) => !i.pull_request && recent(i.created_at));

const body = [
  `Week ${day(since)} to ${day(new Date())}.`,
  '',
  `- Agent PRs: ${pulls.length} (${pulls.filter((p) => p.merged_at).length} merged, ${pulls.filter((p) => p.state === 'closed' && !p.merged_at).length} closed unmerged, ${pulls.filter((p) => p.state === 'open').length} open)`,
  `- Records added (merged): ${added}`,
  `- Claims rejected by the gates or the verifier: ${rejected}; conflicts left out: ${conflicts}`,
  `- Failed required checks: ${failedChecks.length ? failedChecks.join('; ') : 'none'}`,
  `- Model spend reported by the runs: $${spend.toFixed(2)}`,
  `- Error reports from the site: ${reports.length}${reports.length ? ` (${reports.filter((i) => i.state === 'open').length} open)` : ''}`,
  '',
  ...(rows.length
    ? [
        '| PR | state | records | rejected | conflicts | failed checks |',
        '| --- | --- | --- | --- | --- | --- |',
        ...rows,
        '',
      ]
    : []),
  ...(reports.length
    ? ['Error reports:', ...reports.map((i) => `- #${i.number} ${i.title} (${i.state})`), '']
    : []),
  'Written by .github/workflows/agents-weekly.yml.',
].join('\n');
const title = `Historian agents: week of ${day(since)}`;

if (dry) console.log(`${title}\n\n${body}`);
else {
  const i = await api(`/repos/${repo}/issues`, {
    method: 'POST',
    body: JSON.stringify({ title, body, labels: ['agents'] }),
  });
  console.log(`filed ${i.html_url}`);
}
