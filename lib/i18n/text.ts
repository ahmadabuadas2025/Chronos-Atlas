import type { Locale } from '@/i18n/routing';

/** Every user-facing data string carries both languages. */
export interface LocalizedText {
  en: string;
  ar: string;
}

export function pick(text: LocalizedText, locale: Locale): string {
  return text[locale];
}

const ARABIC_INDIC = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicIndicDigits(s: string): string {
  return s.replace(/[0-9]/g, (d) => ARABIC_INDIC[Number(d)] ?? d);
}

/** Digits only (years, codes): 632 -> ٦٣٢ in Arabic. */
export function localizeDigits(s: string, locale: Locale): string {
  return locale === 'ar' ? toArabicIndicDigits(s) : s;
}

/**
 * A formatted number string ("1,234.5") in the locale's script:
 * Arabic uses Arabic-Indic digits, ٬ (U+066C) for thousands and ٫ (U+066B) for decimals.
 */
export function localizeNumberString(s: string, locale: Locale): string {
  if (locale === 'en') return s;
  return toArabicIndicDigits(s.replace(/,/g, '٬').replace(/\./g, '٫'));
}

export function formatNumber(
  n: number,
  locale: Locale,
  {
    grouping = true,
    maxFractionDigits = 2,
  }: { grouping?: boolean; maxFractionDigits?: number } = {},
): string {
  const s = n.toLocaleString('en-US', {
    useGrouping: grouping,
    maximumFractionDigits: maxFractionDigits,
  });
  return localizeNumberString(s, locale);
}

/**
 * Counted noun with correct plural forms. Arabic has six (CLDR):
 * zero, one, two, few (3–10), many (11–99), other.
 */
export interface CountForms {
  en: { one: string; other: string };
  ar: { zero: string; one: string; two: string; few: string; many: string; other: string };
}

const arPlural = new Intl.PluralRules('ar');
const enPlural = new Intl.PluralRules('en');

/** Forms may contain {n} for the localized number. */
export function formatCount(count: number, forms: CountForms, locale: Locale): string {
  const n = formatNumber(count, locale);
  if (locale === 'en') {
    const form = enPlural.select(count) === 'one' ? forms.en.one : forms.en.other;
    return form.replace('{n}', n);
  }
  const category = arPlural.select(count) as keyof CountForms['ar'];
  return (forms.ar[category] ?? forms.ar.other).replace('{n}', n);
}

/** "A, B and C" in the locale's own words and punctuation (Intl.ListFormat). */
export function formatList(items: readonly string[], locale: Locale): string {
  return new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(items);
}
