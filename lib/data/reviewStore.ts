/**
 * File access for the local review page. Only usable with ATLAS_SHOW_DRAFTS=1, never on a
 * deployment (a deployed site's file system is read-only and nothing there should edit data).
 * ATLAS_DATA_DIR points the store at a copy of /data (used by tests).
 */
import { DEPLOYED } from '@/lib/deploy';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
// @ts-expect-error: plain JS module (checked with // @ts-check)
import { run as syncReviewSheet } from '../../scripts/i18n.mjs';
import { applyChange, TABLE_NAMES, type Change, type ChangeResult, type Tables } from './review';

export function reviewEnabled(): boolean {
  return process.env.ATLAS_SHOW_DRAFTS === '1' && !DEPLOYED;
}

const dataDir = () => process.env.ATLAS_DATA_DIR ?? join(process.cwd(), 'data');

export function readTables(): Tables {
  return Object.fromEntries(
    TABLE_NAMES.map((t) => [t, JSON.parse(readFileSync(join(dataDir(), `${t}.json`), 'utf8'))]),
  ) as Tables;
}

/** data/evidence.json (the Historian agents' evidence; empty when there is none). */
export function readEvidence(): {
  record: string;
  field: string;
  value: string;
  verdict: string;
  certainty: string;
  sources: { url: string; quote: string; archive_url: string | null }[];
}[] {
  try {
    return JSON.parse(readFileSync(join(dataDir(), 'evidence.json'), 'utf8'));
  } catch {
    return [];
  }
}

/** Apply, validate and write the changed table. Returns the validation errors on refusal. */
export async function commitChange(change: Change): Promise<ChangeResult> {
  if (!reviewEnabled()) return { ok: false, errors: ['Review is disabled (ATLAS_SHOW_DRAFTS).'] };
  const today = new Date().toISOString().slice(0, 10);
  const result = applyChange(readTables(), change, today);
  if (result.ok) {
    writeFileSync(
      join(dataDir(), `${change.table}.json`),
      JSON.stringify(result.data[change.table], null, 2) + '\n',
    );
    // Keep docs/arabic-review.md in step with the data (only for the real data folder).
    if (!process.env.ATLAS_DATA_DIR) syncReviewSheet();
  }
  return result;
}
