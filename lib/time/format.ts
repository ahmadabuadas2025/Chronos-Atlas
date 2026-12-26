import type { Locale } from '@/i18n/routing';
import { ui, uiText } from '@/lib/i18n/catalog';
import { formatNumber } from '@/lib/i18n/text';
import { hijriSpanForCe } from './hijri';
import type { TimePoint } from './types';

export interface FormatTimeOptions {
  /**
   * Show the Hijri date as well (Islamic focus), after the CE year. A CE year with no known
   * month overlaps two (sometimes three) Hijri years, so it shows their range:
   * "632 CE · 10–11 AH", "٦٣٢ م / ١٠–١١ هـ"; before 622 "500 CE · before Hijra". Tabular
   * (civil) Islamic calendar, lib/time/hijri.ts. Not in deep time.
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

const ahNumber = (n: number, locale: Locale) => formatNumber(n, locale, { grouping: false });

/**
 * The Hijri part for the CE years first…last (a year or a window): "10–11 AH",
 * "before Hijra", "before Hijra – 1 AH"; Arabic "١٠–١١ هـ", "قبل الهجرة".
 */
export function hijriRangeText(first: number, last: number, locale: Locale): string {
  const a = first > 0 ? hijriSpanForCe(first) : null;
  const b = last > 0 ? hijriSpanForCe(last) : null;
  if (!b) return uiText('time.beforeHijra', locale);
  const from = a ? a.from : null;
  if (from === null)
    return uiText('time.ahFromBeforeHijra', locale, { to: ahNumber(b.to, locale) });
  if (from === b.to) return uiText('time.ah', locale, { n: ahNumber(from, locale) });
  return uiText('time.ahRange', locale, {
    from: ahNumber(from, locale),
    to: ahNumber(b.to, locale),
  });
}

/**
 * The parts of a time label, in display order, each a logical (memory-order) string:
 *   ["632 CE"], ["632 CE", "10–11 AH"], ["٦٣٢ م"], ["٦٣٢ م", "١٠–١١ هـ"], ["قبل ٦٦ مليون سنة"].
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
  return [calendar, hijriRangeText(t.year, t.year, locale)];
}

/**
 * Plain-text label (aria-valuetext, titles, tests):
 *   EN "632 CE", "632 CE · 10–11 AH", "500 BCE", "66 million years ago"
 *   AR "٦٣٢ م", "٦٣٢ م / ١٠–١١ هـ", "٥٠٠ ق.م", "قبل ٦٦ مليون سنة"
 */
export function formatTime(t: TimePoint, locale: Locale, options: FormatTimeOptions = {}): string {
  return formatTimeParts(t, locale, options).join(TIME_SEPARATOR[locale]);
}

/**
 * A window of years: "67 CE – 167 CE", in Islamic focus with the Hijri years it overlaps:
 * ["630 CE – 650 CE", "8–30 AH"] (each part in its own <bdi>).
 */
export function formatRangeParts(
  a: TimePoint,
  b: TimePoint,
  locale: Locale,
  options: FormatTimeOptions = {},
): string[] {
  const span = `${formatTimeParts(a, locale)[0]} – ${formatTimeParts(b, locale)[0]}`;
  if (!options.hijri || a.kind !== 'year' || b.kind !== 'year') return [span];
  return [span, hijriRangeText(a.year, b.year, locale)];
}

export function formatRange(
  a: TimePoint,
  b: TimePoint,
  locale: Locale,
  options: FormatTimeOptions = {},
): string {
  return formatRangeParts(a, b, locale, options).join(TIME_SEPARATOR[locale]);
}
