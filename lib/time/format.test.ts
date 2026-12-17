import { describe, expect, it } from 'vitest';
import { formatTime, formatTimeParts } from './format';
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

  it('puts the Hijri year first when asked (Islamic focus)', () => {
    expect(formatTime(year(632), 'en', { hijri: true })).toBe('11 AH · 632 CE');
    expect(formatTime(year(632), 'ar', { hijri: true })).toBe('١١ هـ / ٦٣٢ م');
    expect(formatTime(year(2026), 'ar', { hijri: true })).toBe('١٤٤٨ هـ / ٢٠٢٦ م');
    expect(formatTimeParts(year(632), 'ar', { hijri: true })).toEqual(['١١ هـ', '٦٣٢ م']);
  });

  it('builds the Arabic double date from exactly these code points', () => {
    const cps = (s: string) => [...s].map((c) => c.codePointAt(0)!.toString(16).padStart(4, '0'));
    // ١١ هـ / ٦٣٢ م
    expect(cps(formatTime(year(632), 'ar', { hijri: true }))).toEqual([
      '0661',
      '0661', // ١١
      '0020',
      '0647',
      '0640', // هـ = HEH then TATWEEL (never tatweel first)
      '0020',
      '002f',
      '0020', // " / "
      '0666',
      '0663',
      '0662', // ٦٣٢
      '0020',
      '0645', // م
    ]);
    // Without the Hijri year: ٦٣٢ م
    expect(cps(formatTime(year(632), 'ar'))).toEqual(['0666', '0663', '0662', '0020', '0645']);
    // No bidi controls or isolates inside the logical string; <bdi> isolates in markup.
    expect(formatTime(year(632), 'ar', { hijri: true })).not.toMatch(/[‎‏⁦-⁩‪-‮]/);
  });

  it('never puts a middle dot next to Arabic-Indic digits (it reads as ٠)', () => {
    expect(formatTime(year(632), 'ar', { hijri: true })).not.toContain('·');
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
