/**
 * Review workflow: pure functions that change records (approve, reject, edit text), plus the
 * queue the /review page lists. File reading/writing lives in lib/data/reviewStore.ts.
 *
 * Every change is checked with validateDataset before it is written; a change that would
 * make the data invalid is refused as a whole.
 */
import { localizedFields, validateDataset } from './validate';
import { tables, type TableName } from './schema';

export type Tables = Record<TableName, Record<string, unknown>[]>;

/** Tables a person reviews record by record (the rest are derived from cited datasets). */
export const REVIEW_TABLES = [
  'events',
  'figures',
  'sacred_sequence',
  'documents',
  'images',
  'polities',
  'country_periods',
  'deep_time_stages',
  'deep_time_effects',
  'early_cultures',
  'civilizations_overview',
  'scripture_cards',
] as const satisfies readonly TableName[];
export type ReviewTable = (typeof REVIEW_TABLES)[number];

export const isReviewTable = (t: string): t is ReviewTable =>
  (REVIEW_TABLES as readonly string[]).includes(t);

/** `sample`: a random 5% of the AI-verified records (spot checks; see sampleOf). */
export type QueueFilter = 'pending' | 'arabic' | 'all' | 'sample';

/** Share of AI-verified records the sample view shows. */
export const SAMPLE_SHARE = 0.05;

/** A number in [0, 1) from a string (FNV-1a), so a seed always picks the same records. */
function unit(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h / 2 ** 32;
}

/**
 * A random sample of `share` of the items (at least one when there are any), the same for the
 * same seed (default: the day, so it changes daily and two reviewers on one day see one list).
 */
export function sampleOf<T extends { id: string }>(
  items: T[],
  seed: string,
  share = SAMPLE_SHARE,
): T[] {
  if (!items.length) return [];
  const k = Math.max(1, Math.ceil(items.length * share));
  return [...items].sort((a, b) => unit(`${seed}|${a.id}`) - unit(`${seed}|${b.id}`)).slice(0, k);
}

export interface QueueItem {
  table: ReviewTable;
  id: string;
  record: Record<string, unknown>;
  status: string;
  /** Localized fields whose Arabic is not reviewed yet. */
  unreviewedArabic: string[];
}

export function queue(
  data: Tables,
  table: ReviewTable,
  filter: QueueFilter,
  seed = new Date().toISOString().slice(0, 10),
): QueueItem[] {
  const items = (data[table] ?? [])
    .map((record) => ({
      table,
      id: String(record.id),
      record,
      status: String(record.review_status),
      unreviewedArabic: localizedFields(record)
        .filter(([, t]) => !t.ar_reviewed)
        .map(([path]) => path),
    }))
    .filter((q) =>
      filter === 'all'
        ? true
        : filter === 'arabic'
          ? q.unreviewedArabic.length > 0
          : filter === 'sample'
            ? q.status === 'agent_verified'
            : q.status === 'draft' || q.status === 'verified',
    );
  return filter === 'sample' ? sampleOf(items, seed) : items;
}

export function counts(data: Tables) {
  return Object.fromEntries(
    REVIEW_TABLES.map((t) => [
      t,
      { pending: queue(data, t, 'pending').length, arabic: queue(data, t, 'arabic').length },
    ]),
  ) as Record<ReviewTable, { pending: number; arabic: number }>;
}

export type Change =
  | { kind: 'approve' | 'reject'; table: ReviewTable; id: string; reviewer: string }
  | {
      kind: 'edit';
      table: ReviewTable;
      id: string;
      reviewer: string;
      /** field path ("title", "place.name") → new text and whether the Arabic is now reviewed. */
      texts: Record<string, { en: string; ar: string; ar_reviewed: boolean }>;
    };

export type ChangeResult = { ok: true; data: Tables } | { ok: false; errors: string[] };

function setPath(obj: Record<string, unknown>, path: string, value: unknown) {
  const parts = path.split('.');
  let node = obj;
  for (const p of parts.slice(0, -1)) node = node[p] as Record<string, unknown>;
  node[parts.at(-1)!] = value;
}

/** Apply one reviewer change and validate the whole dataset. Never mutates `data`. */
export function applyChange(data: Tables, change: Change, today: string): ChangeResult {
  const reviewer = change.reviewer.trim();
  if (!reviewer) return { ok: false, errors: ['Enter your name as reviewer first.'] };
  const next = structuredClone(data);
  const record = next[change.table]?.find((r) => r.id === change.id);
  if (!record) return { ok: false, errors: [`${change.table}/${change.id} not found`] };

  if (change.kind === 'edit') {
    const fields = new Map(localizedFields(record));
    for (const [path, t] of Object.entries(change.texts)) {
      const old = fields.get(path);
      if (!old) return { ok: false, errors: [`${path} is not a text field of ${change.id}`] };
      const en = t.en.trim();
      // An imported name may stay untranslated (null); anything else needs Arabic text.
      const ar = t.ar.trim() || (old.ar === null ? null : '');
      // A changed English source sends the Arabic back for review.
      const arReviewed = en === old.en && ar !== null ? t.ar_reviewed : false;
      setPath(record, path, { en, ar, ar_reviewed: arReviewed });
    }
  } else {
    record.review_status = change.kind === 'approve' ? 'approved' : 'rejected';
    record.verified_by = reviewer;
    if (change.table === 'sacred_sequence') record.reviewed_by = reviewer;
  }
  record.updated_at = today;

  const { errors } = validateDataset(next as unknown as Record<TableName, unknown>);
  return errors.length ? { ok: false, errors } : { ok: true, data: next };
}

export const TABLE_NAMES = Object.keys(tables) as TableName[];
