'use client';

import { useLocale, useTranslations } from 'next-intl';
import { TimeLabel } from '@/components/shell/TimeLabel';
import { CountryStats } from './CountryStats';
import type { Locale } from '@/i18n/routing';
import { Link } from '@/i18n/navigation';
import { useCountry } from '@/lib/country/context';
import { useStateQuery } from '@/lib/store/provider';

/** Country view heading: name in both languages, back to the world view (same moment), time. */
export function CountryHeader() {
  const locale = useLocale() as Locale;
  const t = useTranslations('country');
  const country = useCountry();
  const query = useStateQuery();
  if (!country) return null;
  const other = locale === 'ar' ? 'en' : 'ar';
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 px-4 pt-3">
        <div>
          <Link
            href={`/${query}`}
            className="t-label inline-flex min-h-11 items-center text-(--fg-muted) hover:text-(--accent-strong)"
            data-testid="back-to-world"
          >
            <span aria-hidden="true" className="me-2 inline-block rtl:-scale-x-100">
              ←
            </span>
            {t('backToWorld')}
          </Link>
          <h1 className="t-display-lg text-(--accent)" data-testid="country-name">
            {country.name[locale]}
          </h1>
          <p className="t-body text-(--fg-muted)" lang={other} data-testid="country-name-other">
            {country.name[other]}
          </p>
        </div>
        <p className="text-end">
          <span className="t-label block text-(--fg-muted)">{t('now')}</span>
          <TimeLabel className="t-display-md text-(--fg)" testId="country-time" />
        </p>
      </div>
      <CountryStats />
    </>
  );
}
