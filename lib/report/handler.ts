/**
 * POST /api/report-error, as a function of its inputs (tested without a server or GitHub).
 * Off unless ERROR_REPORTS_GITHUB_TOKEN (a fine-grained token with Issues: write on one
 * repository) and ERROR_REPORTS_REPO ("owner/name") are set.
 */
import { createHash } from 'node:crypto';
import { buildIssue, reportInput } from './issue';
import { GLOBAL, PER_CLIENT, RateLimiter } from './rateLimit';

export interface ReportDeps {
  env: Record<string, string | undefined>;
  fetch: typeof fetch;
  /** Does this record exist in the published data? */
  recordExists: (ref: string) => Promise<boolean>;
  siteUrl: string;
  perClient?: RateLimiter;
  global?: RateLimiter;
  now?: number;
}

/** Reports are on when the server can file them (read by the layout and by the route). */
export function reportsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return (
    !!env.ERROR_REPORTS_GITHUB_TOKEN && /^[\w.-]+\/[\w.-]+$/.test(env.ERROR_REPORTS_REPO ?? '')
  );
}

const perClient = new RateLimiter(PER_CLIENT);
const global = new RateLimiter(GLOBAL);

const json = (
  status: number,
  body: Record<string, unknown>,
  headers: Record<string, string> = {},
) => Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });

/** A key for the client that is not its address: a hash with a daily salt and the token. */
function clientKey(req: Request, salt: string, now: number): string {
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || 'unknown';
  const day = new Date(now).toISOString().slice(0, 10);
  return createHash('sha256').update(`${day}|${salt}|${ip}`).digest('hex').slice(0, 24);
}

export async function handleReport(req: Request, deps: ReportDeps): Promise<Response> {
  const token = deps.env.ERROR_REPORTS_GITHUB_TOKEN;
  const repo = deps.env.ERROR_REPORTS_REPO;
  if (!token || !repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) return json(503, { error: 'disabled' });
  if (!(req.headers.get('content-type') ?? '').includes('application/json'))
    return json(415, { error: 'json only' });
  const raw = await req.text();
  if (raw.length > 8000) return json(413, { error: 'too large' });
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json(400, { error: 'invalid json' });
  }
  const parsed = reportInput.safeParse(body);
  if (!parsed.success)
    return json(400, {
      error: 'invalid',
      fields: parsed.error.issues.map((i) => i.path.join('.')),
    });
  const now = deps.now ?? Date.now();
  const wait =
    (deps.perClient ?? perClient).hit(clientKey(req, token.slice(-8), now), now) ||
    (deps.global ?? global).hit('all', now);
  if (wait)
    return json(429, { error: 'rate limited' }, { 'retry-after': String(Math.ceil(wait / 1000)) });
  if (!(await deps.recordExists(parsed.data.record))) return json(404, { error: 'unknown record' });
  const issue = buildIssue(parsed.data, deps.siteUrl);
  const r = await deps.fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'content-type': 'application/json',
    },
    body: JSON.stringify(issue),
  });
  if (!r.ok) return json(502, { error: 'could not file the report' });
  return json(201, { ok: true });
}
