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

export function localizeDigits(s: string, locale: Locale): string {
  return locale === 'ar' ? toArabicIndicDigits(s) : s;
}
