/**
 * Wikidata as a source: the pipeline renders an item's statements as plain text, one statement
 * per line ending in its references ("| refs: …"), or "| refs: none" when it has none or only
 * "imported from Wikimedia project". That text is the snapshot agents quote from, so the
 * tier rule (lib/agents/evidence.ts) can tell referenced statements from bare ones.
 */
import { USER_AGENT } from './config.ts';
import { snapshotFromText, type Snapshot } from './snapshot.ts';

const API = 'https://www.wikidata.org/w/api.php';
/** Properties worth quoting for people and events. */
const PROPS: Record<string, string> = {
  P31: 'instance of', P21: 'sex or gender', P569: 'date of birth', P570: 'date of death',
  P19: 'place of birth', P20: 'place of death', P39: 'position held', P22: 'father', P25: 'mother',
  P53: 'family', P1559: 'name in native language', P580: 'start time', P582: 'end time',
  P1365: 'replaces', P1366: 'replaced by', P585: 'point in time', P276: 'location', P17: 'country',
  P1705: 'native label', P248: 'stated in', P854: 'reference URL', P304: 'page(s)', P813: 'retrieved',
  P143: 'imported from Wikimedia project', P4656: 'Wikimedia import URL', P887: 'based on heuristic',
  P1480: 'sourcing circumstances', P1319: 'earliest date', P1326: 'latest date',
};
/** References that only say where a bot copied the value from. */
const NOT_A_REFERENCE = new Set(['P143', 'P4656', 'P887', 'P813']);

type Snak = { snaktype: string; property: string; datavalue?: { type: string; value: unknown } };
type Claim = { mainsnak: Snak; qualifiers?: Record<string, Snak[]>; references?: { snaks: Record<string, Snak[]> }[]; rank: string };
type Entity = { id: string; labels?: Record<string, { value: string }>; claims?: Record<string, Claim[]> };

async function api(params: Record<string, string>): Promise<unknown> {
  const u = new URL(API);
  for (const [k, v] of Object.entries({ format: 'json', ...params })) u.searchParams.set(k, v);
  const r = await fetch(u, { headers: { 'user-agent': USER_AGENT }, signal: AbortSignal.timeout(30_000) });
  if (!r.ok) throw new Error(`Wikidata HTTP ${r.status}`);
  return r.json();
}

async function entities(ids: string[], props = 'labels|claims'): Promise<Record<string, Entity>> {
  const out: Record<string, Entity> = {};
  for (let i = 0; i < ids.length; i += 50) {
    const j = (await api({ action: 'wbgetentities', ids: ids.slice(i, i + 50).join('|'), props, languages: 'en|ar' })) as { entities: Record<string, Entity> };
    Object.assign(out, j.entities);
  }
  return out;
}

/** A time value as a calendar year (BCE negative; Wikidata's year 0 does not occur for CE). */
export function wdYear(v: { time: string; precision: number }): string {
  const m = /^([+-])(\d+)-/.exec(v.time);
  if (!m) return v.time;
  const y = Number(m[2]) * (m[1] === '-' ? -1 : 1);
  const p = v.precision;
  return p >= 9 ? String(y) : p === 8 ? `${y}s (decade)` : p === 7 ? `century ${Math.ceil(Math.abs(y) / 100)}${y < 0 ? ' BCE' : ''}` : String(y);
}

function snakText(s: Snak, labels: Record<string, string>): string {
  if (s.snaktype !== 'value' || !s.datavalue) return s.snaktype === 'somevalue' ? 'unknown value' : 'no value';
  const v = s.datavalue.value as Record<string, unknown> | string;
  switch (s.datavalue.type) {
    case 'wikibase-entityid': {
      const id = (v as { id: string }).id;
      return `${id} (${labels[id] ?? '?'})`;
    }
    case 'time':
      return wdYear(v as { time: string; precision: number });
    case 'monolingualtext':
      return `${(v as { text: string }).text} [${(v as { language: string }).language}]`;
    case 'string':
      return String(v);
    case 'quantity':
      return String((v as { amount: string }).amount);
    default:
      return JSON.stringify(v);
  }
}

const propName = (p: string) => `${p} ${PROPS[p] ?? ''}`.trim();

/** One line per statement: value, qualifiers, then references. */
export function renderEntity(e: Entity, labels: Record<string, string>): string {
  const lines = [`${e.id} | label en = ${e.labels?.en?.value ?? '?'} | label ar = ${e.labels?.ar?.value ?? '?'}`];
  for (const [p, claims] of Object.entries(e.claims ?? {})) {
    if (!(p in PROPS)) continue;
    for (const c of claims) {
      if (c.rank === 'deprecated') continue;
      const quals = Object.entries(c.qualifiers ?? {}).filter(([q]) => q in PROPS).map(([q, ss]) => `${PROPS[q]} = ${ss.map((s) => snakText(s, labels)).join(', ')}`);
      const refs = (c.references ?? [])
        .map((r) => Object.entries(r.snaks).filter(([q]) => !NOT_A_REFERENCE.has(q)).map(([q, ss]) => `${PROPS[q] ?? q} = ${ss.map((s) => snakText(s, labels)).join(', ')}`).join('; '))
        .filter(Boolean);
      lines.push([`${e.id}`, `${propName(p)} = ${snakText(c.mainsnak, labels)}`, ...quals, `refs: ${refs.length ? refs.join(' || ') : 'none'}`].join(' | '));
    }
  }
  return lines.join('\n');
}

const idsIn = (e: Entity): string[] => {
  const out = new Set<string>();
  const walk = (s: Snak) => {
    if (s.datavalue?.type === 'wikibase-entityid') out.add((s.datavalue.value as { id: string }).id);
  };
  for (const [p, cs] of Object.entries(e.claims ?? {}))
    if (p in PROPS)
      for (const c of cs) {
        walk(c.mainsnak);
        Object.values(c.qualifiers ?? {}).flat().forEach(walk);
        (c.references ?? []).forEach((r) => Object.values(r.snaks).flat().forEach(walk));
      }
  return [...out];
};

export interface WikidataItem {
  snapshot: Snapshot;
  label_en: string | null;
  label_ar: string | null;
  /** P39 position held: value, label and years (for the reign's title). */
  positions: { qid: string; label: string; start: string | null; end: string | null }[];
  /** P21: Q6581097 male, Q6581072 female. */
  gender: 'male' | 'female' | null;
}

/** The item's statements as a snapshot (URL: its Special:EntityData page). */
export async function wikidataItem(qid: string): Promise<WikidataItem> {
  if (!/^Q\d+$/.test(qid)) throw new Error('not a Wikidata item id');
  const e = (await entities([qid]))[qid];
  if (!e?.claims) throw new Error(`${qid} not found`);
  const others = await entities(idsIn(e), 'labels');
  const labels = Object.fromEntries(Object.entries(others).map(([id, x]) => [id, x.labels?.en?.value ?? x.labels?.ar?.value ?? '?']));
  const text = renderEntity(e, labels);
  const snapshot = snapshotFromText(`https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`, text);
  const q = (c: Claim, p: string) => {
    const s = c.qualifiers?.[p]?.[0];
    return s ? snakText(s, labels) : null;
  };
  const positions = (e.claims.P39 ?? []).map((c) => {
    const id = (c.mainsnak.datavalue?.value as { id?: string } | undefined)?.id ?? '';
    return { qid: id, label: labels[id] ?? '?', start: q(c, 'P580'), end: q(c, 'P582') };
  });
  const g = (e.claims.P21?.[0]?.mainsnak.datavalue?.value as { id?: string } | undefined)?.id;
  return {
    snapshot,
    label_en: e.labels?.en?.value ?? null,
    label_ar: e.labels?.ar?.value ?? null,
    positions,
    gender: g === 'Q6581097' ? 'male' : g === 'Q6581072' ? 'female' : null,
  };
}

/** Item search by name (for agents that need a QID). */
export async function wikidataSearch(text: string): Promise<{ id: string; label: string; description: string }[]> {
  const j = (await api({ action: 'wbsearchentities', search: text, language: 'en', limit: '7', type: 'item' })) as { search?: { id: string; label?: string; description?: string }[] };
  return (j.search ?? []).map((s) => ({ id: s.id, label: s.label ?? '', description: s.description ?? '' }));
}
