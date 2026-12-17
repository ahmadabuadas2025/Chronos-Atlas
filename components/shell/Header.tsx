'use client';

import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { deepDiveCountries, type CountryIso } from '@/lib/countries';
import { useAtlasStore } from '@/lib/store/atlas';
import { useStateQuery } from '@/lib/store/hooks';
import { focusModes } from '@/lib/url/state';
import { CompassLogo } from './CompassLogo';

const navItem =
  'engraved font-display inline-flex min-h-11 items-center px-3 text-sm text-parchment/80 hover:text-gold-bright';

export function Header() {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const query = useStateQuery();
  const focus = useAtlasStore((s) => s.focus);
  const setFocus = useAtlasStore((s) => s.setFocus);
  const otherLocale: Locale = locale === 'en' ? 'ar' : 'en';

  const isWorld = pathname === '/';
  const isCountry = pathname.startsWith('/country/');
  const isDeep = pathname.startsWith('/deep-time');

  return (
    <header className="border-b border-bronze bg-panel">
      <a
        href="#map-stage"
        className="sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-50 focus:bg-obsidian focus:p-2"
      >
        {t('app.skipToMap')}
      </a>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
        <Link href={`/${query}`} className="flex min-h-11 items-center gap-2 text-gold">
          <CompassLogo className="size-9" />
          <span className="engraved font-display text-lg text-gold-bright">{t('app.name')}</span>
        </Link>

        <nav aria-label={t('nav.label')} className="flex flex-wrap items-center">
          <Link href={`/${query}`} className={navItem} aria-current={isWorld ? 'page' : undefined}>
            {t('nav.world')}
          </Link>
          <details className="relative">
            <summary
              className={`${navItem} cursor-pointer list-none`}
              aria-current={isCountry ? 'page' : undefined}
            >
              {t('nav.country')}
            </summary>
            <ul
              aria-label={t('nav.chooseCountry')}
              className="absolute start-0 top-full z-40 mt-1 w-56 border border-bronze bg-panel py-1 shadow-lg"
            >
              {(Object.keys(deepDiveCountries) as CountryIso[]).map((iso) => (
                <li key={iso}>
                  <Link
                    href={`/country/${iso}${query}`}
                    className="flex min-h-11 items-center px-3 hover:bg-bronze/40"
                    aria-current={pathname === `/country/${iso}` ? 'page' : undefined}
                  >
                    {deepDiveCountries[iso][locale]}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
          <span
            className={`${navItem} cursor-not-allowed opacity-50`}
            aria-disabled="true"
            title={t('nav.comingSoon')}
          >
            {t('nav.civilizations')}
          </span>
          <span
            className={`${navItem} cursor-not-allowed opacity-50`}
            aria-disabled="true"
            title={t('nav.comingSoon')}
          >
            {t('nav.compare')}
          </span>
          <Link
            href={`/deep-time${query}`}
            className={navItem}
            aria-current={isDeep ? 'page' : undefined}
          >
            {t('nav.deepTime')}
          </Link>
        </nav>

        <div role="group" aria-label={t('focus.label')} className="flex flex-wrap gap-1">
          {focusModes.map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={focus === mode}
              onClick={() => setFocus(mode)}
              className="min-h-11 rounded-full border border-bronze px-3 text-sm aria-pressed:border-gold aria-pressed:bg-gold/15 aria-pressed:text-gold-bright"
            >
              {t(`focus.${mode}`)}
            </button>
          ))}
        </div>

        <form role="search" className="ms-auto" onSubmit={(e) => e.preventDefault()}>
          <label htmlFor="site-search" className="sr-only">
            {t('search.label')}
          </label>
          <input
            id="site-search"
            type="search"
            placeholder={t('search.placeholder')}
            className="min-h-11 w-56 border border-bronze bg-obsidian px-3 text-parchment placeholder:text-parchment/50"
          />
        </form>

        <Link
          href={`${pathname}${query}`}
          locale={otherLocale}
          lang={otherLocale}
          className="engraved font-display inline-flex min-h-11 min-w-11 items-center justify-center border border-bronze px-3 text-gold hover:border-gold"
          aria-label={t('locale.switchTo')}
        >
          {t('locale.short')}
        </Link>
      </div>
    </header>
  );
}
