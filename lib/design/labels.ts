import type { CountForms, LocalizedText } from '@/lib/i18n/text';

export const sourceCountForms: CountForms = {
  en: { one: '{n} source', other: '{n} sources' },
  ar: {
    zero: 'لا مصادر',
    one: 'مصدر واحد',
    two: 'مصدران',
    few: '{n} مصادر',
    many: '{n} مصدرًا',
    other: '{n} مصدر',
  },
};

export const certaintyLevels = ['high', 'medium', 'low', 'traditional'] as const;
export type Certainty = (typeof certaintyLevels)[number];

/** Built-in component strings. Arabic copy is flagged for native review in CLAUDE.md. */
export const certaintyLabel: Record<Certainty, LocalizedText> = {
  high: { en: 'High certainty', ar: 'ثقة عالية' },
  medium: { en: 'Medium certainty', ar: 'ثقة متوسطة' },
  low: { en: 'Low certainty', ar: 'ثقة منخفضة' },
  traditional: { en: 'Traditional dating', ar: 'تأريخ تقليدي' },
};

export const certaintyHint: Record<Certainty, LocalizedText> = {
  high: { en: 'Well attested by independent sources', ar: 'موثّق في مصادر مستقلة' },
  medium: { en: 'Attested, with scholarly debate', ar: 'موثّق مع خلاف بين الباحثين' },
  low: { en: 'Reconstructed or estimated', ar: 'إعادة بناء أو تقدير' },
  traditional: {
    en: 'From religious or traditional accounts',
    ar: 'من الروايات الدينية أو التقليدية',
  },
};

export const uiLabels = {
  noData: { en: '[NO DATA]', ar: '[لا توجد بيانات]' },
  range: { en: 'Range', ar: 'المدى' },
  credit: { en: 'Credit', ar: 'المصدر' },
  license: { en: 'License', ar: 'الترخيص' },
} satisfies Record<string, LocalizedText>;
