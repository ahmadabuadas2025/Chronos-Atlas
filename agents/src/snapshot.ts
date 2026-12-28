/**
 * Source snapshots: the pipeline's own code (never a model) fetches each page, turns it into
 * plain text, stores it under data/raw/snapshots/<sha256>.txt and asks the Wayback Machine to
 * archive it. Agents only ever see this text, wrapped as untrusted data; every quote they
 * cite is matched against it by lib/agents/quote.ts.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { join } from 'node:path';
import { SNAPSHOTS, USER_AGENT } from './config.ts';

export interface Snapshot {
  url: string;
  text: string;
  sha256: string;
  retrieved_at: string;
  /** Resolves to the Wayback copy's URL, or null when archiving failed. */
  archive: Promise<string | null>;
}

const MAX_BYTES = 5_000_000;
const MAX_TEXT = 2_000_000;

/** Only public https pages: no IP literals, localhost or internal names (an injected page
 * must not steer the fetcher at the machine it runs on). */
export function checkUrl(raw: string): URL {
  const u = new URL(raw);
  if (u.protocol !== 'https:') throw new Error('only https URLs');
  const h = u.hostname.toLowerCase();
  if (isIP(h.replace(/^\[|\]$/g, '')) || h === 'localhost' || /\.(local|internal|lan|home)$/.test(h) || !h.includes('.'))
    throw new Error('not a public host');
  if (u.username || u.password) throw new Error('no credentials in URLs');
  u.hash = '';
  return u;
}

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', shy: '',
};

/** HTML → readable text (block elements become line breaks). Deterministic. */
export function htmlToText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|iframe|head)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<(br|hr)\b[^>]*>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6]|section|article|blockquote|dd|dt|table|ul|ol|header|footer|figcaption)\s*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n: string) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/[ \t\f\v ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function readCapped(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.byteLength;
    if (n > MAX_BYTES) {
      await reader.cancel();
      throw new Error('page too large');
    }
    chunks.push(value);
  }
  return new TextDecoder('utf-8').decode(Buffer.concat(chunks));
}

/** Ask the Wayback Machine for a copy: a recent one if it has it, else save one. Never throws. */
export async function archive(url: string): Promise<string | null> {
  if (process.env.AGENT_NO_ARCHIVE === '1') return null;
  const signal = AbortSignal.timeout(90_000);
  const headers = { 'user-agent': USER_AGENT };
  try {
    const a = await fetch(`https://archive.org/wayback/available?url=${encodeURIComponent(url)}`, { headers, signal });
    const j = (await a.json()) as { archived_snapshots?: { closest?: { url?: string; available?: boolean; timestamp?: string } } };
    const c = j.archived_snapshots?.closest;
    // A copy from the last 30 days is as good as a new one.
    if (c?.available && c.url && c.timestamp && Date.now() - Date.parse(`${c.timestamp.slice(0, 4)}-${c.timestamp.slice(4, 6)}-${c.timestamp.slice(6, 8)}`) < 30 * 864e5)
      return c.url.replace(/^http:/, 'https:');
    const s = await fetch(`https://web.archive.org/save/${url}`, { headers, signal, redirect: 'follow' });
    const loc = s.headers.get('content-location');
    if (loc?.startsWith('/web/')) return `https://web.archive.org${loc}`;
    if (/web\.archive\.org\/web\/\d+/.test(s.url)) return s.url;
    return null;
  } catch {
    return null;
  }
}

/**
 * robots.txt: a site that disallows automated access is never fetched (and a page that
 * answers 403 is reported as unreadable, never fetched another way). Rules for "*" and for
 * this client, longest match wins; no robots.txt (404) means allowed.
 */
const robots = new Map<string, Promise<{ allow: string[]; disallow: string[] }>>();

export function parseRobots(txt: string, agent = 'historian-pipeline'): { allow: string[]; disallow: string[] } {
  const groups: { agents: string[]; allow: string[]; disallow: string[] }[] = [];
  let cur: (typeof groups)[number] | null = null;
  let lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    const key = (m[1] ?? '').toLowerCase();
    const val = (m[2] ?? '').trim();
    if (key === 'user-agent') {
      if (!cur || !lastWasAgent) groups.push((cur = { agents: [], allow: [], disallow: [] }));
      cur.agents.push(val.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!cur) continue;
    if (key === 'allow' && val) cur.allow.push(val);
    if (key === 'disallow' && val) cur.disallow.push(val);
  }
  const mine = groups.filter((g) => g.agents.some((a) => a !== '*' && agent.startsWith(a)));
  const use = mine.length ? mine : groups.filter((g) => g.agents.includes('*'));
  return { allow: use.flatMap((g) => g.allow), disallow: use.flatMap((g) => g.disallow) };
}

export function robotsAllows(rules: { allow: string[]; disallow: string[] }, path: string): boolean {
  const match = (rule: string) => {
    // "*" matches anything, a final "$" anchors the end; everything else is literal.
    const anchored = rule.endsWith('$');
    const body = (anchored ? rule.slice(0, -1) : rule)
      .split('*')
      .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
      .join('.*');
    return new RegExp(`^${body}${anchored ? '$' : ''}`).test(path) ? rule.length : -1;
  };
  const a = Math.max(-1, ...rules.allow.map(match));
  const d = Math.max(-1, ...rules.disallow.map(match));
  return d < 0 || a >= d;
}

async function allowedByRobots(u: URL): Promise<boolean> {
  let p = robots.get(u.origin);
  if (!p) {
    p = fetch(`${u.origin}/robots.txt`, { headers: { 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(15_000) })
      .then(async (r) => (r.ok ? parseRobots(await r.text()) : { allow: [], disallow: [] }))
      .catch(() => ({ allow: [], disallow: [] }));
    robots.set(u.origin, p);
  }
  return robotsAllows(await p, u.pathname + u.search);
}

/** Snapshots already taken in this run, by URL. */
const taken = new Map<string, Promise<Snapshot>>();

export function snapshotsTaken(): Map<string, Promise<Snapshot>> {
  return taken;
}

export function saveSnapshotText(text: string): string {
  const sha256 = createHash('sha256').update(text, 'utf8').digest('hex');
  mkdirSync(SNAPSHOTS, { recursive: true });
  const p = join(SNAPSHOTS, `${sha256}.txt`);
  if (!existsSync(p)) writeFileSync(p, text, 'utf8');
  return sha256;
}

/** Fetch (once per run), convert, store and archive a page. */
export function snapshot(rawUrl: string): Promise<Snapshot> {
  const url = checkUrl(rawUrl).toString();
  const hit = taken.get(url);
  if (hit) return hit;
  const p = (async (): Promise<Snapshot> => {
    if (!(await allowedByRobots(new URL(url)))) throw new Error('robots.txt disallows automated access to this page');
    const res = await fetch(url, {
      headers: { 'user-agent': USER_AGENT, accept: 'text/html,text/plain;q=0.9,*/*;q=0.1' },
      redirect: 'follow',
      signal: AbortSignal.timeout(30_000),
    });
    if (res.status === 401 || res.status === 403 || res.status === 429)
      throw new Error(`HTTP ${res.status}: the site refuses automated access; use another source (never a copy fetched around the block)`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    checkUrl(res.url); // redirects must stay public too
    const type = res.headers.get('content-type') ?? '';
    if (!/text\/html|text\/plain|application\/xhtml/.test(type)) throw new Error(`unsupported content (${type || 'unknown'})`);
    const body = await readCapped(res);
    const text = (/html/.test(type) ? htmlToText(body) : body.trim()).slice(0, MAX_TEXT);
    if (text.length < 200) throw new Error('page has almost no text (maybe it needs JavaScript)');
    return { url, text, sha256: saveSnapshotText(text), retrieved_at: new Date().toISOString(), archive: archive(url) };
  })();
  taken.set(url, p);
  p.catch(() => taken.delete(url));
  return p;
}

/** A snapshot made from text the pipeline produced itself (Wikidata renderings). */
export function snapshotFromText(url: string, text: string): Snapshot {
  const s: Snapshot = { url, text, sha256: saveSnapshotText(text), retrieved_at: new Date().toISOString(), archive: archive(url) };
  taken.set(url, Promise.resolve(s));
  return s;
}
