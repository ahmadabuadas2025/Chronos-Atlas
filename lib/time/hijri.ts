/**
 * Hijri year for a CE year label.
 *
 * A CE year overlaps two Hijri years, so a single label needs a rule. We use the
 * tabular (civil) Islamic calendar year that is current on 1 July of the CE year
 * (Julian calendar up to 1582, Gregorian after). 622 CE, which contains the start
 * of the era (16 July 622, Julian), maps to 1 AH. Years before 622 have no Hijri year.
 */
const ISLAMIC_EPOCH_JDN = 1948440; // 16 July 622 (Julian), civil epoch

function jdnJulian(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - 32083;
}

function jdnGregorian(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return (
    d +
    Math.floor((153 * mm + 2) / 5) +
    365 * yy +
    Math.floor(yy / 4) -
    Math.floor(yy / 100) +
    Math.floor(yy / 400) -
    32045
  );
}

export function hijriYearForCe(year: number): number | null {
  if (!Number.isInteger(year) || year < 622) return null;
  const jdn = year > 1582 ? jdnGregorian(year, 7, 1) : jdnJulian(year, 7, 1);
  const ah = Math.floor((30 * (jdn - ISLAMIC_EPOCH_JDN) + 10646) / 10631);
  return Math.max(1, ah);
}

/** Julian Day Number of a CE date: Julian calendar before 15 October 1582, Gregorian from then. */
export function jdnForCe(y: number, m: number, d: number): number {
  const gregorian = y > 1582 || (y === 1582 && (m > 10 || (m === 10 && d >= 15)));
  return gregorian ? jdnGregorian(y, m, d) : jdnJulian(y, m, d);
}

/**
 * Tabular (arithmetic, civil) Islamic date of a Julian Day Number: 30-year cycle with leap
 * years 2, 5, 7, 10, 13, 16, 18, 21, 24, 26, 29, epoch Friday 16 July 622 (Julian). The same
 * calendar as Intl's `islamic-civil`; Umm al-Qura is not used because it covers only modern
 * dates. Null before the epoch (before the Hijra).
 */
export function hijriFromJdn(jdn: number): { year: number; month: number; day: number } | null {
  if (jdn < ISLAMIC_EPOCH_JDN) return null;
  const year = Math.floor((30 * (jdn - ISLAMIC_EPOCH_JDN) + 10646) / 10631);
  const startOfYear = ISLAMIC_EPOCH_JDN + 354 * (year - 1) + Math.floor((3 + 11 * year) / 30);
  const month = Math.min(12, Math.ceil((jdn - (29 + startOfYear)) / 29.5) + 1);
  const startOfMonth = startOfYear + Math.ceil(29.5 * (month - 1));
  return { year, month, day: jdn - startOfMonth + 1 };
}

/**
 * The Hijri years a CE year overlaps (a CE year of 365 days always touches two Hijri years of
 * 354, sometimes three): `from` is the Hijri year on 1 January, null when 1 January is before
 * the Hijra (622 CE), `to` the year on 31 December. Null for years entirely before the Hijra.
 *   621 → null · 622 → {from: null, to: 1} · 632 → {10, 11} · 1258 → {656, 657} · 1924 → {1342, 1343}
 */
export function hijriSpanForCe(year: number): { from: number | null; to: number } | null {
  if (!Number.isInteger(year) || year < 622) return null;
  const last = hijriFromJdn(jdnForCe(year, 12, 31));
  if (!last) return null;
  return { from: hijriFromJdn(jdnForCe(year, 1, 1))?.year ?? null, to: last.year };
}
