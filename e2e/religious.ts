import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Whether religious content is on screen in the build under test: a drafts build
 * (ATLAS_SHOW_DRAFTS=1) shows it all; a production build shows what the owner approved.
 * Since the owner's approval (2026-12-31) no religious record is a draft, so both show it.
 */
type Row = {
  id: string;
  tier?: number | null;
  religious?: boolean;
  note?: { religious?: boolean } | null;
  review_status?: string;
};

const dataDir = join(process.cwd(), 'data');
const rows = (table: string): Row[] => {
  try {
    const d = JSON.parse(readFileSync(join(dataDir, `${table}.json`), 'utf8'));
    return Array.isArray(d) ? d : [];
  } catch {
    return [];
  }
};
const isReligious = (r: Row) => r.religious === true || r.note?.religious === true;

/**
 * Religious records still waiting for the owner's approval, as `table/id`. Ranked century
 * events (a tier) are left out: they arrive as drafts batch by batch, and e2e/events.spec.ts
 * checks them itself; the specs using this look at prophets, the sacred lane and stories.
 */
export function religiousDrafts(): string[] {
  return readdirSync(dataDir)
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => {
      const table = f.slice(0, -5);
      return rows(table)
        .filter(
          (r) =>
            isReligious(r) &&
            !(table === 'events' && r.tier != null) &&
            r.review_status !== 'approved' &&
            r.review_status !== 'rejected',
        )
        .map((r) => `${table}/${r.id}`);
    });
}

export const SHOW_DRAFTS = process.env.ATLAS_SHOW_DRAFTS === '1';
/** True when every religious record the tests look at is visible in this build. */
export const RELIGIOUS_SHOWN = SHOW_DRAFTS || religiousDrafts().length === 0;

/** Whether one record shows in a production build (approved), or in a drafts build (not rejected). */
export function published(table: string, id: string): boolean {
  const r = rows(table).find((x) => x.id === id);
  if (!r || r.review_status === 'rejected') return false;
  return SHOW_DRAFTS || !isReligious(r) || r.review_status === 'approved';
}

/** Approved (or, in a drafts build, any unrejected) entries of a table. */
export const publishedCount = (table: string) =>
  rows(table).filter((r) => published(table, r.id)).length;

/** What a production build (a deployment) shows: approved religious records only. */
export function approved(table: string, id: string): boolean {
  const r = rows(table).find((x) => x.id === id);
  return (
    !!r && r.review_status !== 'rejected' && (!isReligious(r) || r.review_status === 'approved')
  );
}
export const approvedCount = (table: string) =>
  rows(table).filter((r) => approved(table, r.id)).length;
