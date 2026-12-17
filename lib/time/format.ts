import type { Locale } from '@/i18n/routing';
import { localizeDigits } from '@/lib/i18n/text';
import type { TimePoint } from './types';

/**
 * Basic label for a time point. Phase 3 replaces this with the full formatter
 * (million/billion units and Hijri years).
 */
export function formatTimeBasic(t: TimePoint, locale: Locale): string {
  if (t.kind === 'ago') {
    const n = Math.round(t.yearsAgo).toLocaleString('en-US');
    return locale === 'ar' ? `قبل ${localizeDigits(n, locale)} سنة` : `${n} years ago`;
  }
  const abs = String(Math.abs(t.year));
  if (locale === 'ar') return `${localizeDigits(abs, locale)} ${t.year < 0 ? 'ق.م' : 'م'}`;
  return `${abs} ${t.year < 0 ? 'BCE' : 'CE'}`;
}
