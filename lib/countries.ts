import type { LocalizedText } from '@/lib/i18n/text';

/** The deep-dive countries for the MVP, keyed by lowercase ISO 3166-1 alpha-3 code. */
export const deepDiveCountries = {
  egy: { en: 'Egypt', ar: 'مصر' },
  irq: { en: 'Iraq', ar: 'العراق' },
  irn: { en: 'Iran', ar: 'إيران' },
  sau: { en: 'Saudi Arabia', ar: 'السعودية' },
  syr: { en: 'Syria', ar: 'سوريا' },
  tur: { en: 'Turkey', ar: 'تركيا' },
  chn: { en: 'China', ar: 'الصين' },
  ind: { en: 'India', ar: 'الهند' },
  ita: { en: 'Italy', ar: 'إيطاليا' },
  mex: { en: 'Mexico', ar: 'المكسيك' },
} as const satisfies Record<string, LocalizedText>;

export type CountryIso = keyof typeof deepDiveCountries;

export function isCountryIso(iso: string): iso is CountryIso {
  return Object.hasOwn(deepDiveCountries, iso);
}
