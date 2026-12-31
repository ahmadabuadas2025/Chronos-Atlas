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

describe('review queue', () => {
  it('lists drafts and records with unreviewed Arabic', () => {
    expect(queue(data, 'events', 'pending').length).toBeGreaterThan(40);
    const arabic = queue(data, 'events', 'arabic');
    expect(arabic.find((q) => q.id === 'kitos-war')!.unreviewedArabic).toEqual(['summary']);
    expect(counts(data).sacred_sequence.pending).toBe(27);
  });
});

describe('applyChange', () => {
  const today = '2026-12-18';

  it('approve records the reviewer; the sacred lane also gets reviewed_by', () => {
    const r = applyChange(
      data,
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
    expect(find(data, 'sacred_sequence', 'sacred-musa').review_status).toBe('draft');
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
