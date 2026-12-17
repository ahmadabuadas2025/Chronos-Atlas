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
