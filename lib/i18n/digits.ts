'use client';

import { useSyncExternalStore } from 'react';

import { DIGITS_COOKIE, digitStyleFrom, type DigitStyle } from './digitsCookie';

export type { DigitStyle };

/**
 * Digit setting for the Arabic UI: Arabic-Indic digits by default, Latin digits on request.
 * Stored in a cookie (`chronos-digits=latn`, one year) that the server reads, so the first paint
 * is right: the layout sets <html data-digits="latn">, and the digit fonts in globals.css draw
 * Arabic-Indic digits with Latin glyphs before any script runs. After hydration `DigitShaper`
 * rewrites the text itself (copy and paste, assistive technology) and keeps doing so as the page
 * updates. Formatting code always produces Arabic-Indic digits in Arabic.
 */
const KEY = DIGITS_COOKIE;
const YEAR = 365 * 24 * 3600;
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
    if (cp >= ARABIC_INDIC_ZERO && cp <= ARABIC_INDIC_ZERO + 9)
      out += String(cp - ARABIC_INDIC_ZERO);
    else if (cp >= EXT_ARABIC_INDIC_ZERO && cp <= EXT_ARABIC_INDIC_ZERO + 9)
      out += String(cp - EXT_ARABIC_INDIC_ZERO);
    else if (cp === ARABIC_THOUSANDS) out += ',';
    else if (cp === ARABIC_DECIMAL) out += '.';
    else out += ch;
  }
  return out;
}

function readCookie(): string | undefined {
  for (const part of document.cookie.split(';')) {
    const [k, v] = part.trim().split('=');
    if (k === KEY) return v;
  }
  return undefined;
}

function writeCookie(style: DigitStyle) {
  document.cookie =
    style === 'latn'
      ? `${KEY}=latn; path=/; max-age=${YEAR}; samesite=lax`
      : `${KEY}=; path=/; max-age=0; samesite=lax`;
}

let migrated = false;
/** The phase-13 setting lived in localStorage: move it to the cookie once. */
function migrate() {
  if (migrated) return;
  migrated = true;
  try {
    if (localStorage.getItem(KEY) === 'latn') {
      localStorage.removeItem(KEY);
      if (readCookie() !== 'latn') writeCookie('latn');
    }
  } catch {
    /* storage unavailable */
  }
}

export function digitStyle(): DigitStyle {
  if (typeof document === 'undefined') return 'arab';
  migrate();
  return digitStyleFrom(readCookie());
}

function sync() {
  if (typeof document !== 'undefined') document.documentElement.dataset.digits = digitStyle();
  for (const l of listeners) l();
}

export function setDigitStyle(style: DigitStyle) {
  writeCookie(style);
  sync();
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  if (listeners.size === 1) sync();
  return () => {
    listeners.delete(onChange);
  };
}

export function useDigitStyle(): DigitStyle {
  return useSyncExternalStore(subscribe, digitStyle, () => 'arab');
}
