'use client';

import { useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/routing';

/** A polity or place name: Arabic when we have it, otherwise the English, marked as such. */
export function PlaceName({
  en,
  ar,
  locale,
  className,
}: {
  en: string;
  ar: string | null;
  locale: Locale;
  className?: string;
}) {
  const t = useTranslations('map');
  if (locale === 'ar' && ar) return <span className={className}>{ar}</span>;
  return (
    <span className={className} title={locale === 'ar' ? t('englishName') : undefined}>
      <span lang="en">{en}</span>
      {locale === 'ar' ? (
        <>
          {' '}
          {/* Marks an English fallback in the Arabic UI; the title explains it. */}
          <abbr
            lang="en"
            className="t-caption border border-(--line) px-1 align-middle font-normal text-(--fg-muted) no-underline"
            aria-label={t('englishName')}
            data-testid="en-marker"
          >
            EN
          </abbr>
        </>
      ) : null}
    </span>
  );
}
