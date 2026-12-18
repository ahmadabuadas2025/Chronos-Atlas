/**
 * A person's life as one compact range: "c. 570–632 CE" (EN), "نحو ٥٧٠–٦٣٢ م" (AR, from the
 * catalog). The era is written once when both ends share it; "c." marks a year stored with a
 * range (`earliest`/`latest`). Unknown ends use the `unknown` text.
 */
import type { Locale } from '@/i18n/routing';
import type { TimeValue } from '@/lib/data/schema';
import { formatTime } from '@/lib/time/format';

const approximate = (v: TimeValue) => v.earliest !== undefined || v.latest !== undefined;
const asText = (v: TimeValue, locale: Locale) =>
  formatTime(
    'ago' in v ? { kind: 'ago', yearsAgo: v.ago } : { kind: 'year', year: v.year },
    locale,
  );

export function lifeRangeText(
  born: TimeValue | null,
  died: TimeValue | null,
  locale: Locale,
  words: { circa: (date: string) => string; unknown: string },
): string {
  const a = born ? asText(born, locale) : null;
  const z = died ? asText(died, locale) : null;
  let first = a ?? words.unknown;
  const last = z ?? words.unknown;
  // Shared era suffix ("CE", "م"): write it once.
  if (a && z) {
    const era = z.slice(z.lastIndexOf(' '));
    if (z.lastIndexOf(' ') > 0 && a.endsWith(era) && a.lastIndexOf(' ') === a.length - era.length)
      first = a.slice(0, a.length - era.length);
  }
  if (born && approximate(born)) first = words.circa(first);
  const end = died && approximate(died) ? words.circa(last) : last;
  return `${first}–${end}`;
}
