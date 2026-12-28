// @ts-check
/**
 * One-time repository setup for the Historian agents (the owner runs it; it changes settings):
 *   GITHUB_ADMIN_TOKEN=<token with Administration + Variables + Issues write> node scripts/agents/setup-repo.mjs [--dry]
 * - allow auto-merge (squash) and delete branches after merge;
 * - branch protection on main: the agent-checks jobs (plus ci) required, branches up to date;
 *   admins not enforced, so the owner can still push phase commits to main;
 * - repository variable AGENT_AUTOMERGE=off (switch to "on" after the first three PRs);
 * - labels agents and error-report.
 * The token is read from the environment only and never printed.
 */
const token = process.env.GITHUB_ADMIN_TOKEN;
const repo = process.env.GITHUB_REPOSITORY ?? 'ahmadabuadas2025/Chronos-Atlas';
const dry = process.argv.includes('--dry');
if (!token && !dry) throw new Error('Set GITHUB_ADMIN_TOKEN (never commit it).');

export const REQUIRED = [
  'quote-check',
  'source-rule',
  'conflicts',
  'religious-drafts',
  'data-validation',
  'check',
];

async function call(method, path, body) {
  if (dry) return void console.log(method, path, body ? JSON.stringify(body) : '');
  const r = await fetch(`https://api.github.com${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'content-type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok && !(r.status === 422 && method === 'POST'))
    throw new Error(`${method} ${path}: HTTP ${r.status} ${await r.text()}`);
  console.log(method, path, r.status);
  return r.status;
}

await call('PATCH', `/repos/${repo}`, {
  allow_auto_merge: true,
  allow_squash_merge: true,
  delete_branch_on_merge: true,
});
await call('PUT', `/repos/${repo}/branches/main/protection`, {
  required_status_checks: { strict: true, contexts: REQUIRED },
  enforce_admins: false,
  required_pull_request_reviews: null,
  restrictions: null,
});
const v = await call('POST', `/repos/${repo}/actions/variables`, {
  name: 'AGENT_AUTOMERGE',
  value: 'off',
});
if (v === 422) console.log('AGENT_AUTOMERGE already exists: left as it is');
for (const [name, color, description] of [
  ['agents', 'c9a24a', 'Opened by the Historian agents'],
  ['error-report', '9c3d26', 'Filed from the site (Report an error)'],
  ['research-crew', '2f5d8a', 'Opened by chronos-research-crew'],
])
  await call('POST', `/repos/${repo}/labels`, { name, color, description });
