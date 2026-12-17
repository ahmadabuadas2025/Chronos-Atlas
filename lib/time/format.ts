import type { Locale } from '@/i18n/routing';
import { formatNumber } from '@/lib/i18n/text';
import { hijriYearForCe } from './hijri';
import type { TimePoint } from './types';

export interface FormatTimeOptions {
  /** Append the Hijri year (Islamic focus). Ignored before 622 CE and in deep time. */
  hijri?: boolean;
}

/**
 * Separator between the CE and Hijri years. Arabic uses " / " (the usual way to write
 * a double date) because a middle dot is easily misread as the Arabic-Indic zero "٠".
 */
export const TIME_SEPARATOR: Record<Locale, string> = { en: ' · ', ar: ' / ' };

function fmt(n: number, locale: Locale, grouping: boolean): string {
  return formatNumber(n, locale, { grouping });
}

function formatYearsAgo(yearsAgo: number, locale: Locale): string {
  const units = [
    { size: 1e9, en: 'billion', ar: 'مليار', arPlural: 'مليارات' },
    { size: 1e6, en: 'million', ar: 'مليون', arPlural: 'ملايين' },
  ];
  const unit = units.find((u) => yearsAgo >= u.size);
  if (!unit) {
    const n = fmt(Math.round(yearsAgo), locale, true);
    return locale === 'ar' ? `قبل ${n} سنة` : `${n} years ago`;
  }
  const value = Math.round((yearsAgo / unit.size) * 100) / 100;
  const n = fmt(value, locale, true);
  if (locale === 'en') return `${n} ${unit.en} years ago`;
  // Arabic counted-noun rule: 3–10 take the plural (ملايين، مليارات).
  const word = Number.isInteger(value) && value >= 3 && value <= 10 ? unit.arPlural : unit.ar;
  return `قبل ${n} ${word} سنة`;
}

/**
 * Human label for a moment, in logical (memory) order:
 *   EN "632 CE · 11 AH", "500 BCE", "66 million years ago"
 *   AR "٦٣٢ م / ١١ هـ",  "٥٠٠ ق.م", "قبل ٦٦ مليون سنة"
 */
export function formatTime(t: TimePoint, locale: Locale, options: FormatTimeOptions = {}): string {
  if (t.kind === 'ago') return formatYearsAgo(t.yearsAgo, locale);

  const bce = t.year < 0;
  const abs = fmt(Math.abs(t.year), locale, false);
  let label = locale === 'ar' ? `${abs} ${bce ? 'ق.م' : 'م'}` : `${abs} ${bce ? 'BCE' : 'CE'}`;

  if (options.hijri) {
    const ah = hijriYearForCe(t.year);
    if (ah !== null) {
      const n = fmt(ah, locale, false);
      label += TIME_SEPARATOR[locale] + (locale === 'ar' ? `${n} هـ` : `${n} AH`);
    }
  }
  return label;
}
