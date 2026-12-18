'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { isReviewTable, type Change } from '@/lib/data/review';
import { commitChange, reviewEnabled } from '@/lib/data/reviewStore';

const REVIEWER_COOKIE = 'atlas-reviewer';

export async function getReviewer(): Promise<string> {
  return (await cookies()).get(REVIEWER_COOKIE)?.value ?? '';
}

function back(form: FormData, params: Record<string, string>) {
  const url = new URL(String(form.get('return') || '/en/review'), 'http://local');
  for (const k of ['saved', 'error', 'at']) url.searchParams.delete(k);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  redirect(`${url.pathname}${url.search}`);
}

export async function setReviewer(form: FormData) {
  if (!reviewEnabled()) return;
  const name = String(form.get('reviewer') ?? '')
    .trim()
    .slice(0, 80);
  (await cookies()).set(REVIEWER_COOKIE, name, { httpOnly: true, sameSite: 'strict', path: '/' });
  back(form, {});
}

/**
 * Approve / reject / save. One server action per button (formAction): the submit button's
 * name/value is not reliably part of the action's FormData.
 */
export async function approveRecord(form: FormData) {
  await reviewRecord(form, 'approve');
}
export async function rejectRecord(form: FormData) {
  await reviewRecord(form, 'reject');
}
export async function editRecord(form: FormData) {
  await reviewRecord(form, 'edit');
}

async function reviewRecord(form: FormData, intent: 'approve' | 'reject' | 'edit') {
  if (!reviewEnabled()) return;
  const table = String(form.get('table'));
  const id = String(form.get('id'));
  if (!isReviewTable(table)) return;
  const reviewer = await getReviewer();

  let change: Change;
  if (intent === 'approve' || intent === 'reject') {
    change = { kind: intent, table, id, reviewer };
  } else {
    const texts: Extract<Change, { kind: 'edit' }>['texts'] = {};
    for (const path of form.getAll('field').map(String)) {
      texts[path] = {
        en: String(form.get(`${path}::en`) ?? ''),
        ar: String(form.get(`${path}::ar`) ?? ''),
        ar_reviewed: form.get(`${path}::ok`) === 'on',
      };
    }
    change = { kind: 'edit', table, id, reviewer, texts };
  }

  const result = await commitChange(change);
  revalidatePath('/[locale]/review', 'page');
  if (result.ok) back(form, { saved: id, at: id });
  else back(form, { error: result.errors.slice(0, 5).join('\n'), at: id });
}
