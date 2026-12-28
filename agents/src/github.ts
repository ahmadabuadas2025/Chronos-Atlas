/**
 * Branch, commit, push and pull request for one piece. The branch is written in a temporary
 * `git worktree` (owner's rule: never copies with links or junctions), so the working copy
 * someone may be using is not touched. The PR is opened with the REST API (token:
 * AGENT_GITHUB_TOKEN, else GH_TOKEN / GITHUB_TOKEN); auto-merge uses `gh pr merge --auto
 * --squash`, only when AGENT_AUTOMERGE=on.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { REPO } from './config.ts';

const git = (cwd: string, ...a: string[]) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

export function token(): string | null {
  return process.env.AGENT_GITHUB_TOKEN || process.env.GH_TOKEN || process.env.GITHUB_TOKEN || null;
}

export function repoSlug(): { owner: string; repo: string } {
  const url = git(REPO, 'remote', 'get-url', 'origin');
  const m = /github\.com[/:]([^/]+)\/(.+?)(\.git)?$/.exec(url);
  if (!m?.[1] || !m[2]) throw new Error(`origin is not a GitHub repository: ${url}`);
  return { owner: m[1], repo: m[2] };
}

/** Write `files` (repo-relative path → content) on a new branch off origin/main, commit, push. */
export function commitOnBranch(
  branch: string,
  files: Record<string, string>,
  message: string,
  /** Runs in the worktree after the files are written (e.g. regenerate the Arabic review sheet). */
  prepare?: (dir: string) => string[],
): string {
  git(REPO, 'fetch', 'origin', 'main');
  const dir = join(tmpdir(), `historian-${branch.replace(/[^a-z0-9]+/gi, '-')}`);
  git(REPO, 'worktree', 'add', '-b', branch, dir, 'origin/main');
  try {
    for (const [path, content] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), content, 'utf8');
    }
    const extra = prepare?.(dir) ?? [];
    git(dir, 'add', '--', ...Object.keys(files), ...extra);
    git(dir, '-c', 'user.name=Historian agents', '-c', 'user.email=agents@users.noreply.github.com', 'commit', '-m', message);
    git(dir, 'push', '-u', 'origin', branch);
    return git(dir, 'rev-parse', 'HEAD');
  } finally {
    git(REPO, 'worktree', 'remove', dir);
  }
}

async function gh(path: string, init: RequestInit & { body?: string } = {}): Promise<unknown> {
  const t = token();
  if (!t) throw new Error('no GitHub token (AGENT_GITHUB_TOKEN)');
  const r = await fetch(`https://api.github.com${path}`, {
    ...init,
    headers: { authorization: `Bearer ${t}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'content-type': 'application/json' },
  });
  const body = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok) throw new Error(`GitHub ${r.status} ${path}: ${String(body.message ?? '')}`);
  return body;
}

export async function openPr(branch: string, title: string, body: string): Promise<{ number: number; url: string }> {
  const { owner, repo } = repoSlug();
  const pr = (await gh(`/repos/${owner}/${repo}/pulls`, { method: 'POST', body: JSON.stringify({ title, head: branch, base: 'main', body }) })) as { number: number; html_url: string };
  await gh(`/repos/${owner}/${repo}/issues/${pr.number}/labels`, { method: 'POST', body: JSON.stringify({ labels: ['agents'] }) }).catch(() => undefined);
  return { number: pr.number, url: pr.html_url };
}

/** `gh pr merge --auto --squash` (merges once the required checks pass). */
export function enableAutoMerge(url: string): string {
  if (process.env.AGENT_AUTOMERGE !== 'on') return 'auto-merge off (AGENT_AUTOMERGE is not "on")';
  try {
    execFileSync('gh', ['pr', 'merge', url, '--auto', '--squash'], { stdio: 'inherit', env: { ...process.env, GH_TOKEN: token() ?? '' } });
    return 'auto-merge enabled (squash, after the required checks)';
  } catch (e) {
    return `auto-merge not enabled: ${(e as Error).message}`;
  }
}

/** For a dry run: write the files into a folder instead of a branch. */
export function writeDryRun(dir: string, files: Record<string, string>): void {
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), content, 'utf8');
  }
}
