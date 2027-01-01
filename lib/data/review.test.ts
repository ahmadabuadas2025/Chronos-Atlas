import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyChange, counts, queue, REVIEW_TABLES, TABLE_NAMES, type Tables } from './review';
import en from '@/messages/en.json';

const root = join(__dirname, '..', '..');
const data = Object.fromEntries(
  TABLE_NAMES.map((t) => [t, JSON.parse(readFileSync(join(root, 'data', `${t}.json`), 'utf8'))]),
) as Tables;
const find = (d: Tables, table: keyof Tables, id: string) => d[table].find((r) => r.id === id)!;
/** The data as it was before the owner's approval (2026-12-31): events and sacred lane drafts. */
const drafts = (() => {
  const d = structuredClone(data);
  for (const t of ['events', 'sacred_sequence'] as const)
    for (const r of d[t] as {
      review_status: string;
      verified_by: string | null;
      reviewed_by?: string | null;
    }[]) {
      r.review_status = 'draft';
      r.verified_by = null;
      if (t === 'sacred_sequence') r.reviewed_by = null;
    }
  return d;
})();

describe('review queue', () => {
  it('lists drafts and records with unreviewed Arabic', () => {
    expect(queue(drafts, 'events', 'pending').length).toBeGreaterThan(40);
    // Everything the owner approved (2026-12-31) stays approved: what is pending now is only
    // the century events agents added since, awaiting review.
    const pending = queue(data, 'events', 'pending').map((q) => q.record);
    expect(
      pending.filter((r) => r.created_by !== 'agent' || String(r.updated_at) < '2027-01-01'),
    ).toEqual([]);
    const arabic = queue(data, 'events', 'arabic');
    expect(arabic.find((q) => q.id === 'kitos-war')!.unreviewedArabic).toEqual(['summary']);
    expect(counts(drafts).sacred_sequence.pending).toBe(27);
    expect(counts(data).sacred_sequence.pending).toBe(0);
  });
});

describe('applyChange', () => {
  const today = '2026-12-18';

  it('approve records the reviewer; the sacred lane also gets reviewed_by', () => {
    const r = applyChange(
      drafts,
      { kind: 'approve', table: 'sacred_sequence', id: 'sacred-musa', reviewer: 'A. Reviewer' },
      today,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(find(r.data, 'sacred_sequence', 'sacred-musa')).toMatchObject({
      review_status: 'approved',
      verified_by: 'A. Reviewer',
      reviewed_by: 'A. Reviewer',
      updated_at: today,
    });
    // The input is untouched.
    expect(find(drafts, 'sacred_sequence', 'sacred-musa').review_status).toBe('draft');
  });

  it('reject marks the record rejected', () => {
    const r = applyChange(
      data,
      { kind: 'reject', table: 'events', id: 'hijra', reviewer: 'R' },
      today,
    );
    expect(r.ok && find(r.data, 'events', 'hijra').review_status).toBe('rejected');
  });

  it('edit saves text and the Arabic review flag; a changed English source resets it', () => {
    const r = applyChange(
      data,
      {
        kind: 'edit',
        table: 'events',
        id: 'battle-of-badr',
        reviewer: 'R',
        texts: {
          title: { en: 'Battle of Badr', ar: 'غزوة بدر الكبرى', ar_reviewed: true },
          summary: { en: 'Changed English.', ar: 'نص', ar_reviewed: true },
        },
      },
      today,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const e = find(r.data, 'events', 'battle-of-badr') as { title: unknown; summary: unknown };
    expect(e.title).toEqual({ en: 'Battle of Badr', ar: 'غزوة بدر الكبرى', ar_reviewed: true });
    expect(e.summary).toEqual({ en: 'Changed English.', ar: 'نص', ar_reviewed: false });
  });

  it('refuses changes that break the data, and changes without a reviewer', () => {
    const bad = applyChange(
      data,
      {
        kind: 'edit',
        table: 'events',
        id: 'hijra',
        reviewer: 'R',
        texts: { title: { en: 'Hijra', ar: '', ar_reviewed: true } },
      },
      today,
    );
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.errors.join('\n')).toMatch(/events\/hijra: title\.ar/);
    expect(
      applyChange(data, { kind: 'approve', table: 'events', id: 'hijra', reviewer: ' ' }, today).ok,
    ).toBe(false);
    expect(
      applyChange(
        data,
        {
          kind: 'edit',
          table: 'events',
          id: 'hijra',
          reviewer: 'R',
          texts: { nope: { en: 'x', ar: 'س', ar_reviewed: false } },
        },
        today,
      ).ok,
    ).toBe(false);
  });
});

describe('review page labels', () => {
  it('every review table has a label (no MISSING_MESSAGE on /review)', () => {
    const labels = (en as { review: { tables: Record<string, string> } }).review.tables;
    for (const t of REVIEW_TABLES) expect(labels[t], t).toBeTruthy();
  });
});
