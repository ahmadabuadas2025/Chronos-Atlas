import { describe, expect, it } from 'vitest';
import { formatCount, formatNumber, localizeNumberString, type CountForms } from './text';

const sources: CountForms = {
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

describe('Arabic numbers', () => {
  it('uses Arabic-Indic digits and Arabic separators', () => {
    expect(formatNumber(1234, 'ar')).toBe('١٬٢٣٤');
    expect(formatNumber(13.8, 'ar')).toBe('١٣٫٨');
    expect(localizeNumberString('1,100', 'ar')).toBe('١٬١٠٠');
    expect(formatNumber(1234, 'en')).toBe('1,234');
  });
});

describe('formatCount', () => {
  it('handles English singular and plural', () => {
    expect(formatCount(1, sources, 'en')).toBe('1 source');
    expect(formatCount(2, sources, 'en')).toBe('2 sources');
  });

  it('handles all Arabic plural categories', () => {
    expect(formatCount(0, sources, 'ar')).toBe('لا مصادر');
    expect(formatCount(1, sources, 'ar')).toBe('مصدر واحد');
    expect(formatCount(2, sources, 'ar')).toBe('مصدران');
    expect(formatCount(3, sources, 'ar')).toBe('٣ مصادر');
    expect(formatCount(11, sources, 'ar')).toBe('١١ مصدرًا');
    expect(formatCount(100, sources, 'ar')).toBe('١٠٠ مصدر');
  });
});
