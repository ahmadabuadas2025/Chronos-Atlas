'use client';

import { useLocale } from 'next-intl';
import type { Locale } from '@/i18n/routing';
import { useAtlas } from '@/lib/store/provider';
import { formatTime } from '@/lib/time/format';

/** The selected moment; shows the Hijri year in Islamic focus. */
export function TimeLabel({ className, testId }: { className?: string; testId?: string }) {
  const locale = useLocale() as Locale;
  const time = useAtlas((s) => s.time);
  const focus = useAtlas((s) => s.focus);
  return (
    <span className={className} data-testid={testId}>
      {formatTime(time, locale, { hijri: focus === 'islam' })}
    </span>
  );
}
