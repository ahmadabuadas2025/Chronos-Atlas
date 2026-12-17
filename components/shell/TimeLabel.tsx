'use client';

import { useLocale } from 'next-intl';
import type { Locale } from '@/i18n/routing';
import { useAtlas } from '@/lib/store/provider';
import { TimeText } from './TimeText';

/** The selected moment; in Islamic focus the Hijri year comes first. */
export function TimeLabel({ className, testId }: { className?: string; testId?: string }) {
  const locale = useLocale() as Locale;
  const time = useAtlas((s) => s.time);
  const focus = useAtlas((s) => s.focus);
  return (
    <span className={className} data-testid={testId}>
      <TimeText time={time} locale={locale} options={{ hijri: focus === 'islam' }} />
    </span>
  );
}
