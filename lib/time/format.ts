import type { Locale } from '@/i18n/routing';
import { ui, uiText } from '@/lib/i18n/catalog';
import { formatNumber } from '@/lib/i18n/text';
import { hijriYearForCe } from './hijri';
import type { TimePoint } from './types';

export interface FormatTimeOptions {
  /**
   * Show the Hijri year as well (Islamic focus). The Hijri year comes first:
   * "11 AH · 632 CE", "١١ هـ / ٦٣٢ م". Ignored before 622 CE and in deep time.
   */
  hijri?: boolean;
}

/**
 * Separator between the Hijri and CE years (messages: time.separator). Arabic uses " / "
 * (the usual way to write a double date) because a middle dot is misread as the zero "٠".
 */
export const TIME_SEPARATOR: Record<Locale, string> = ui('time.separator');

const pluralRules: Record<Locale, Intl.PluralRules> = {
  en: new Intl.PluralRules('en'),
  ar: new Intl.PluralRules('ar'),
};

function formatYearsAgo(yearsAgo: number, locale: Locale): string {
  const units = [
    { size: 1e9, key: 'time.billionYearsAgo' },
    { size: 1e6, key: 'time.millionYearsAgo' },
  ];
  const unit = units.find((u) => yearsAgo >= u.size);
  if (!unit) {
    return uiText('time.yearsAgo', locale, { n: formatNumber(Math.round(yearsAgo), locale) });
  }
  const value = Math.round((yearsAgo / unit.size) * 100) / 100;
  // Arabic counted nouns follow the CLDR category: 3–10 take the plural (ملايين، مليارات).
  const category = pluralRules[locale].select(value);
  return uiText(`${unit.key}.${category}`, locale, { n: formatNumber(value, locale) });
}

/**
 * The parts of a time label, in display order, each a logical (memory-order) string:
 *   ["632 CE"], ["11 AH", "632 CE"], ["٦٣٢ م"], ["١١ هـ", "٦٣٢ م"], ["قبل ٦٦ مليون سنة"].
 * Render each part in its own <bdi> (see <TimeText>) so the bidi algorithm never
 * reorders digits across the separator.
 */
export function formatTimeParts(
  t: TimePoint,
  locale: Locale,
  options: FormatTimeOptions = {},
): string[] {
  if (t.kind === 'ago') return [formatYearsAgo(t.yearsAgo, locale)];

  const n = formatNumber(Math.abs(t.year), locale, { grouping: false });
  const calendar = uiText(t.year < 0 ? 'time.bce' : 'time.ce', locale, { n });
  if (!options.hijri) return [calendar];

  const ah = hijriYearForCe(t.year);
  if (ah === null) return [calendar];
  const hijri = uiText('time.ah', locale, { n: formatNumber(ah, locale, { grouping: false }) });
  return [hijri, calendar];
}

/**
 * Plain-text label (aria-valuetext, titles, tests):
 *   EN "632 CE", "11 AH · 632 CE", "500 BCE", "66 million years ago"
 *   AR "٦٣٢ م", "١١ هـ / ٦٣٢ م", "٥٠٠ ق.م", "قبل ٦٦ مليون سنة"
 */
export function formatTime(t: TimePoint, locale: Locale, options: FormatTimeOptions = {}): string {
  return formatTimeParts(t, locale, options).join(TIME_SEPARATOR[locale]);
}
