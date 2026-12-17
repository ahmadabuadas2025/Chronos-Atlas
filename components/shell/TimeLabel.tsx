'use client';

import { useLocale } from 'next-intl';
import type { Locale } from '@/i18n/routing';
import { useAtlasStore } from '@/lib/store/atlas';
import { formatTimeBasic } from '@/lib/time/format';

export function TimeLabel({ className }: { className?: string }) {
  const locale = useLocale() as Locale;
  const time = useAtlasStore((s) => s.time);
  return <span className={className}>{formatTimeBasic(time, locale)}</span>;
}
