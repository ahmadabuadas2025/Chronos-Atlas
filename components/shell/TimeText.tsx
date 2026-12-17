import type { Locale } from '@/i18n/routing';
import { formatTimeParts, TIME_SEPARATOR, type FormatTimeOptions } from '@/lib/time/format';
import type { TimePoint } from '@/lib/time/types';

/**
 * A time label with each date part in its own <bdi>, so the bidi algorithm never
 * reorders digits across the separator ("١١ هـ / ٦٣٢ م" stays in that order).
 */
export function TimeText({
  time,
  locale,
  options,
}: {
  time: TimePoint;
  locale: Locale;
  options?: FormatTimeOptions;
}) {
  const parts = formatTimeParts(time, locale, options);
  return parts.map((part, i) => (
    <span key={i}>
      {i > 0 ? TIME_SEPARATOR[locale] : null}
      <bdi>{part}</bdi>
    </span>
  ));
}
