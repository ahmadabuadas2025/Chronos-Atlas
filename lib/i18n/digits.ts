'use client';

import { useSyncExternalStore } from 'react';

/**
 * Digit setting for the Arabic UI (phase 13): Arabic-Indic digits by default, Latin digits on
 * request. Stored in localStorage (`chronos-digits` = "latn"), mirrored to
 * <html data-digits="arab|latn">. Formatting always produces Arabic-Indic digits in Arabic (the
 * server cannot know a browser's setting); when Latin is chosen, `DigitShaper` rewrites the
 * digits on the page and keeps doing so as it updates.
 */
const KEY = 'chronos-digits';
export type DigitStyle = 'arab' | 'latn';
const listeners = new Set<() => void>();

const ARABIC_INDIC_ZERO = 0x0660;
const EXT_ARABIC_INDIC_ZERO = 0x06f0;
const ARABIC_THOUSANDS = 0x066c;
const ARABIC_DECIMAL = 0x066b;

/** True when `s` holds an Arabic-Indic digit or an Arabic number separator. */
export function hasArabicDigits(s: string): boolean {
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    if (
      (cp >= ARABIC_INDIC_ZERO && cp <= ARABIC_INDIC_ZERO + 9) ||
      (cp >= EXT_ARABIC_INDIC_ZERO && cp <= EXT_ARABIC_INDIC_ZERO + 9) ||
      cp === ARABIC_THOUSANDS ||
      cp === ARABIC_DECIMAL
    )
      return true;
  }
  return false;
}

/** Arabic-Indic (and Persian) digits to ASCII; ٬ to "," and ٫ to ".". */
export function latinizeDigits(s: string): string {
  if (!hasArabicDigits(s)) return s;
  let out = '';
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    if (cp >= ARABIC_INDIC_ZERO && cp <= ARABIC_INDIC_ZERO + 9) out += String(cp - ARABIC_INDIC_ZERO);
    else if (cp >= EXT_ARABIC_INDIC_ZERO && cp <= EXT_ARABIC_INDIC_ZERO + 9)
      out += String(cp - EXT_ARABIC_INDIC_ZERO);
    else if (cp === ARABIC_THOUSANDS) out += ',';
    else if (cp === ARABIC_DECIMAL) out += '.';
    else out += ch;
  }
  return out;
}

export function digitStyle(): DigitStyle {
  if (typeof window === 'undefined') return 'arab';
  try {
    return localStorage.getItem(KEY) === 'latn' ? 'latn' : 'arab';
  } catch {
    return 'arab';
  }
}

function sync() {
  if (typeof document !== 'undefined') document.documentElement.dataset.digits = digitStyle();
  for (const l of listeners) l();
}

export function setDigitStyle(style: DigitStyle) {
  try {
    if (style === 'latn') localStorage.setItem(KEY, 'latn');
    else localStorage.removeItem(KEY);
  } catch {
    /* private mode: lasts for this page only */
  }
  sync();
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => e.key === KEY && sync();
  window.addEventListener('storage', onStorage);
  if (listeners.size === 1) sync();
  return () => {
    listeners.delete(onChange);
    window.removeEventListener('storage', onStorage);
  };
}

export function useDigitStyle(): DigitStyle {
  return useSyncExternalStore(subscribe, digitStyle, () => 'arab');
}
