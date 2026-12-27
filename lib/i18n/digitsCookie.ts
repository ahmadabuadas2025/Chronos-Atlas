/**
 * The digit setting's cookie (shared by the server layout and the client setting, so it lives
 * outside the 'use client' module): `chronos-digits=latn` = Latin digits in the Arabic UI.
 */
export const DIGITS_COOKIE = 'chronos-digits';
export type DigitStyle = 'arab' | 'latn';

/** The style a cookie value asks for (anything else is the default, Arabic-Indic). */
export function digitStyleFrom(value: string | undefined | null): DigitStyle {
  return value === 'latn' ? 'latn' : 'arab';
}
