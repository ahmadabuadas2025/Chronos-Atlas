import { describe, expect, it } from 'vitest';
import { formatRange, formatTime, formatTimeParts } from './format';
import { hijriFromJdn, hijriSpanForCe, hijriYearForCe, jdnForCe } from './hijri';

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

  it('adds the range of Hijri years a CE year overlaps (Islamic focus)', () => {
    expect(formatTime(year(632), 'en', { hijri: true })).toBe('632 CE · 10–11 AH');
    expect(formatTime(year(632), 'ar', { hijri: true })).toBe('٦٣٢ م / ١٠–١١ هـ');
    expect(formatTime(year(2026), 'ar', { hijri: true })).toBe('٢٠٢٦ م / ١٤٤٧–١٤٤٨ هـ');
    expect(formatTimeParts(year(632), 'ar', { hijri: true })).toEqual(['٦٣٢ م', '١٠–١١ هـ']);
  });

  it('handles the seams: 621, 622, 1258, 1924', () => {
    expect(formatTime(year(621), 'en', { hijri: true })).toBe('621 CE · before Hijra');
    expect(formatTime(year(622), 'en', { hijri: true })).toBe('622 CE · before Hijra – 1 AH');
    expect(formatTime(year(622), 'ar', { hijri: true })).toBe('٦٢٢ م / قبل الهجرة – ١ هـ');
    expect(formatTime(year(623), 'en', { hijri: true })).toBe('623 CE · 1–2 AH');
    // 1 Muharram 656 fell about 8 January 1258: this CE year touches three Hijri years.
    expect(formatTime(year(1258), 'en', { hijri: true })).toBe('1258 CE · 655–657 AH');
    expect(formatTime(year(1924), 'en', { hijri: true })).toBe('1924 CE · 1342–1343 AH');
  });

  it('formats windows with the Hijri years they overlap', () => {
    expect(formatRange(year(630), year(650), 'en', { hijri: true })).toBe(
      '630 CE – 650 CE · 8–30 AH',
    );
    expect(formatRange(year(600), year(640), 'en', { hijri: true })).toBe(
      '600 CE – 640 CE · before Hijra – 20 AH',
    );
    expect(formatRange(year(67), year(167), 'en', { hijri: true })).toBe(
      '67 CE – 167 CE · before Hijra',
    );
    expect(formatRange(year(67), year(167), 'en')).toBe('67 CE – 167 CE');
  });

  it('builds the Arabic double date from exactly these code points', () => {
    const cps = (s: string) => [...s].map((c) => c.codePointAt(0)!.toString(16).padStart(4, '0'));
    // ٦٣٢ م / ١٠–١١ هـ
    expect(cps(formatTime(year(632), 'ar', { hijri: true }))).toEqual([
      '0666',
      '0663',
      '0662', // ٦٣٢
      '0020',
      '0645', // م
      '0020',
      '002f',
      '0020', // " / "
      '0661',
      '0660', // ١٠
      '2013', // en dash
      '0661',
      '0661', // ١١
      '0020',
      '0647',
      '0640', // هـ = HEH then TATWEEL (never tatweel first)
    ]);
    // Without the Hijri year: ٦٣٢ م
    expect(cps(formatTime(year(632), 'ar'))).toEqual(['0666', '0663', '0662', '0020', '0645']);
    // No bidi controls or isolates inside the logical string; <bdi> isolates in markup.
    expect(formatTime(year(632), 'ar', { hijri: true })).not.toMatch(/[‎‏⁦-⁩‪-‮]/);
  });

  it('never puts a middle dot next to Arabic-Indic digits (it reads as ٠)', () => {
    expect(formatTime(year(632), 'ar', { hijri: true })).not.toContain('·');
  });

  it('says "before Hijra" before 622', () => {
    expect(formatTime(year(500), 'en', { hijri: true })).toBe('500 CE · before Hijra');
    expect(formatTime(year(-500), 'ar', { hijri: true })).toBe('٥٠٠ ق.م / قبل الهجرة');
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

describe('hijriSpanForCe / hijriFromJdn', () => {
  it('gives the Hijri years on 1 January and 31 December', () => {
    expect(hijriSpanForCe(621)).toBeNull();
    expect(hijriSpanForCe(622)).toEqual({ from: null, to: 1 });
    expect(hijriSpanForCe(632)).toEqual({ from: 10, to: 11 });
    expect(hijriSpanForCe(1258)).toEqual({ from: 655, to: 657 }); // three: 656 began ~8 Jan 1258
    expect(hijriSpanForCe(1924)).toEqual({ from: 1342, to: 1343 }); // caliphate abolished, Rajab 1342
  });

  it('starts the era on 16 July 622 (Julian) = 1 Muharram 1 AH', () => {
    expect(hijriFromJdn(jdnForCe(622, 7, 15))).toBeNull();
    expect(hijriFromJdn(jdnForCe(622, 7, 16))).toEqual({ year: 1, month: 1, day: 1 });
  });

  it('switches from the Julian to the Gregorian calendar on 15 October 1582', () => {
    expect(jdnForCe(1582, 10, 15) - jdnForCe(1582, 10, 4)).toBe(1);
  });

  it("agrees day by day with Intl's islamic-civil calendar", () => {
    const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-civil-nu-latn', {
      timeZone: 'UTC',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    });
    // JDN → a UTC Date (proleptic Gregorian, as Intl uses): JDN 2440588 = 1970-01-01.
    for (let jdn = jdnForCe(622, 7, 16); jdn < jdnForCe(2077, 1, 1); jdn += 997) {
      const parts = fmt.formatToParts(new Date((jdn - 2440588) * 86400000));
      const get = (t: string) => Number(parts.find((p) => p.type === t)?.value.replace(/\D/g, ''));
      expect(hijriFromJdn(jdn), `JDN ${jdn}`).toEqual({
        year: get('year'),
        month: get('month'),
        day: get('day'),
      });
    }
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
