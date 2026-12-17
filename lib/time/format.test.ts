import { describe, expect, it } from 'vitest';
import { formatTime } from './format';
import { hijriYearForCe } from './hijri';

const year = (y: number) => ({ kind: 'year' as const, year: y });
const ago = (n: number) => ({ kind: 'ago' as const, yearsAgo: n });

describe('formatTime: recorded history', () => {
  it('formats CE and BCE in English', () => {
    expect(formatTime(year(632), 'en')).toBe('632 CE');
    expect(formatTime(year(-500), 'en')).toBe('500 BCE');
    expect(formatTime(year(2026), 'en')).toBe('2026 CE');
  });

  it('formats CE and BCE in Arabic: number first, then the era', () => {
    expect(formatTime(year(632), 'ar')).toBe('٦٣٢ م');
    expect(formatTime(year(-500), 'ar')).toBe('٥٠٠ ق.م');
    // Logical order check: first code point is the digit, last is the era letter.
    const s = formatTime(year(632), 'ar');
    expect(s.codePointAt(0)).toBe(0x0666); // ٦
    expect(s.at(-1)).toBe('م');
  });

  it('appends the Hijri year when asked', () => {
    expect(formatTime(year(632), 'en', { hijri: true })).toBe('632 CE · 11 AH');
    expect(formatTime(year(632), 'ar', { hijri: true })).toBe('٦٣٢ م / ١١ هـ');
    expect(formatTime(year(2026), 'ar', { hijri: true })).toBe('٢٠٢٦ م / ١٤٤٨ هـ');
  });

  it('never puts a middle dot next to Arabic-Indic digits (it reads as ٠)', () => {
    expect(formatTime(year(632), 'ar', { hijri: true })).not.toContain('·');
  });

  it('writes the Hijri suffix number-first: "١١ هـ"', () => {
    const s = formatTime(year(632), 'ar', { hijri: true });
    expect(s.endsWith('١١ هـ')).toBe(true);
  });

  it('omits the Hijri year before 622', () => {
    expect(formatTime(year(500), 'en', { hijri: true })).toBe('500 CE');
    expect(formatTime(year(-500), 'ar', { hijri: true })).toBe('٥٠٠ ق.م');
  });
});

describe('formatTime: deep time', () => {
  it('uses million/billion units', () => {
    expect(formatTime(ago(66_000_000), 'en')).toBe('66 million years ago');
    expect(formatTime(ago(66_000_000), 'ar')).toBe('قبل ٦٦ مليون سنة');
    expect(formatTime(ago(13_800_000_000), 'en')).toBe('13.8 billion years ago');
    expect(formatTime(ago(13_800_000_000), 'ar')).toBe('قبل ١٣٫٨ مليار سنة');
    expect(formatTime(ago(4_540_000_000), 'en')).toBe('4.54 billion years ago');
  });

  it('uses the Arabic plural for 3–10', () => {
    expect(formatTime(ago(7_000_000), 'ar')).toBe('قبل ٧ ملايين سنة');
    expect(formatTime(ago(2_800_000), 'ar')).toBe('قبل ٢٫٨ مليون سنة');
  });

  it('writes full grouped numbers below a million', () => {
    expect(formatTime(ago(300_000), 'en')).toBe('300,000 years ago');
    expect(formatTime(ago(300_000), 'ar')).toBe('قبل ٣٠٠٬٠٠٠ سنة');
  });
});

describe('hijriYearForCe', () => {
  it('matches known anchors', () => {
    expect(hijriYearForCe(621)).toBeNull();
    expect(hijriYearForCe(622)).toBe(1);
    expect(hijriYearForCe(632)).toBe(11); // death of the Prophet ﷺ, Rabi al-Awwal 11 AH
    expect(hijriYearForCe(1453)).toBe(857); // conquest of Constantinople, 857 AH
    expect(hijriYearForCe(2026)).toBe(1448);
  });
});
