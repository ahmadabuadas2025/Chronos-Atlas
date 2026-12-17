import { ui } from '@/lib/i18n/catalog';
import type { LocalizedText } from '@/lib/i18n/text';

const ISO_CODES = ['egy', 'irq', 'irn', 'sau', 'syr', 'tur', 'chn', 'ind', 'ita', 'mex'] as const;

export type CountryIso = (typeof ISO_CODES)[number];

/** The deep-dive countries for the MVP, keyed by lowercase ISO 3166-1 alpha-3 code. */
export const deepDiveCountries = Object.fromEntries(
  ISO_CODES.map((iso) => [iso, ui(`countries.${iso}`)]),
) as Record<CountryIso, LocalizedText>;

export function isCountryIso(iso: string): iso is CountryIso {
  return (ISO_CODES as readonly string[]).includes(iso);
}
