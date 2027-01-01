'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState } from 'react';
import { Chip } from '@/components/ui/Chip';
import { CloseIcon, MenuIcon, SearchIcon } from '@/components/ui/icons';
import { Link, usePathname } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { deepDiveCountries, type CountryIso } from '@/lib/countries';
import { ui } from '@/lib/i18n/catalog';
import { useAtlas, useStateQuery } from '@/lib/store/provider';
import { focusModes } from '@/lib/url/state';
import { CompassLogo } from './CompassLogo';
import { SiteSearch, useSearchHandoff } from './SiteSearch';

const navLink =
  't-label inline-flex min-h-11 items-center whitespace-nowrap px-1.5 text-(--fg) hover:text-(--accent-strong) aria-[current=page]:text-(--accent-strong) [&:lang(en)]:text-[0.75rem] [&:lang(en)]:tracking-[1.5px]';
const iconButton =
  'inline-flex size-11 shrink-0 items-center justify-center border border-(--control-line) text-(--fg) hover:border-(--accent) hover:text-(--accent)';

function useEscape(active: boolean, onEscape: () => void) {
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onEscape();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, onEscape]);
}

/**
 * Layout by width:
 *   ≥1280px: one row, full search field.
 *   900–1279px: one row, search collapses to an icon button.
 *   <900px: nav and focus chips move into a menu.
 */
export function Header() {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const query = useStateQuery();
  const focus = useAtlas((s) => s.focus);
  const setFocus = useAtlas((s) => s.setFocus);
  const otherLocale: Locale = locale === 'en' ? 'ar' : 'en';
  useSearchHandoff();

  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const searchToggle = useRef<HTMLButtonElement>(null);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const searchPopId = useId();

  useEscape(searchOpen, () => {
    setSearchOpen(false);
    searchToggle.current?.focus();
  });
  useEscape(menuOpen, () => {
    setMenuOpen(false);
    menuToggle.current?.focus();
  });
  useEffect(() => {
    if (searchOpen) searchInput.current?.focus();
  }, [searchOpen]);

  const current = (match: boolean) => (match ? ('page' as const) : undefined);
  const isWorld = pathname === '/';
  const isCountry = pathname.startsWith('/country/');
  const isDeep = pathname.startsWith('/deep-time');
  const countries = Object.keys(deepDiveCountries) as CountryIso[];

  const focusChips = (
    <div
      role="group"
      aria-label={t('focus.label')}
      className="flex flex-wrap gap-1.5 nav:flex-nowrap"
    >
      {focusModes.map((mode) => (
        <Chip key={mode} pressed={focus === mode} onClick={() => setFocus(mode)} size="sm">
          {t(`focus.${mode}`)}
        </Chip>
      ))}
    </div>
  );

  const disabledItem = (label: string) => (
    <span
      className={`${navLink} cursor-not-allowed opacity-60`}
      aria-disabled="true"
      title={t('nav.comingSoon')}
    >
      {label}
    </span>
  );

  return (
    <header className="surface-dark relative z-30 border-b border-(--line)">
      <a
        href="#map-stage"
        className="sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-50 focus:bg-obsidian focus:p-2"
      >
        {t('app.skipToMap')}
      </a>

      <div className="flex items-center gap-2 px-4 py-1.5">
        <Link
          href={`/${query}`}
          className="flex min-h-11 min-w-0 items-center gap-2 text-(--accent)"
        >
          <CompassLogo className="size-9 shrink-0" />
          {/* Smaller English wordmark on narrow phones: at 375px the 18px one pushed the buttons
              19px past the edge. It may also shrink and clip (min-w-0, overflow-x clip) rather than
              push them: before the self-hosted fonts arrive the fallback is wider (33px at 375px). */}
          <span className="t-display-md min-w-0 overflow-x-clip whitespace-nowrap text-(--accent-strong) [&:lang(en)]:text-[1.125rem] max-[420px]:[&:lang(en)]:text-[0.9375rem]">
            {t('app.name')}
          </span>
        </Link>

        {/* Desktop nav (≥900px) */}
        <nav aria-label={t('nav.label')} className="hidden items-center nav:flex">
          <Link href={`/${query}`} className={navLink} aria-current={current(isWorld)}>
            {t('nav.world')}
          </Link>
          <details className="relative">
            <summary
              className={`${navLink} cursor-pointer list-none`}
              aria-current={current(isCountry)}
            >
              {t('nav.country')}
            </summary>
            <ul
              aria-label={t('nav.chooseCountry')}
              className="surface-dark absolute start-0 top-full z-40 mt-1 w-56 border border-(--line) py-1"
            >
              {countries.map((iso) => (
                <li key={iso}>
                  <Link
                    href={`/country/${iso}${query}`}
                    className="t-body-sm flex min-h-11 items-center px-3 hover:bg-bronze aria-[current=page]:text-(--accent-strong)"
                    aria-current={current(pathname === `/country/${iso}`)}
                  >
                    {deepDiveCountries[iso][locale]}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
          {disabledItem(t('nav.civilizations'))}
          {disabledItem(t('nav.compare'))}
          <Link href={`/deep-time${query}`} className={navLink} aria-current={current(isDeep)}>
            {t('nav.deepTime')}
          </Link>
        </nav>

        <div className="hidden nav:block">{focusChips}</div>

        <div className="ms-auto flex items-center gap-2">
          {/* Full search field (≥1280px) */}
          <form role="search" className="hidden xl:block" onSubmit={(e) => e.preventDefault()}>
            {/* Narrower below 1440px: the English row has little slack at 1280px (wider text on Linux). */}
            <SiteSearch id="site-search" inputClassName="w-28 min-[1440px]:w-40" />
          </form>

          {/* Search icon (<1280px) */}
          <button
            ref={searchToggle}
            type="button"
            className={`${iconButton} xl:hidden`}
            aria-label={t('search.label')}
            aria-expanded={searchOpen}
            aria-controls={searchPopId}
            onClick={() => setSearchOpen((o) => !o)}
          >
            <SearchIcon />
          </button>

          <Link
            href={`${pathname}${query}`}
            locale={otherLocale}
            lang={otherLocale}
            className={`${iconButton} t-label px-2`}
          >
            {/* The visible short name starts the accessible name (WCAG 2.5.3 label in name). */}
            {ui('locale.short')[otherLocale]}
            <span className="sr-only"> {ui('locale.endonym')[otherLocale]}</span>
          </Link>

          {/* Menu (<900px) */}
          <button
            ref={menuToggle}
            type="button"
            className={`${iconButton} nav:hidden`}
            aria-label={t('nav.menu')}
            aria-expanded={menuOpen}
            aria-controls={menuId}
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>

      {searchOpen ? (
        <form
          id={searchPopId}
          role="search"
          className="surface-dark absolute inset-x-0 top-full border-b border-(--line) px-4 py-3 xl:hidden"
          onSubmit={(e) => e.preventDefault()}
        >
          <SiteSearch
            id="site-search-pop"
            inputRef={searchInput}
            inputClassName="w-full"
            onPicked={() => setSearchOpen(false)}
          />
        </form>
      ) : null}

      {menuOpen ? (
        <div
          id={menuId}
          className="surface-dark absolute inset-x-0 top-full border-b border-(--line) px-4 pb-4 nav:hidden"
        >
          <nav aria-label={t('nav.label')}>
            <ul className="flex flex-col">
              <li>
                <Link href={`/${query}`} className={navLink} aria-current={current(isWorld)}>
                  {t('nav.world')}
                </Link>
              </li>
              <li>
                <span className="t-label block pt-2 text-(--fg-muted)">{t('nav.country')}</span>
                <ul aria-label={t('nav.chooseCountry')} className="grid grid-cols-2">
                  {countries.map((iso) => (
                    <li key={iso}>
                      <Link
                        href={`/country/${iso}${query}`}
                        className="t-body-sm flex min-h-11 items-center px-2 hover:text-(--accent-strong) aria-[current=page]:text-(--accent-strong)"
                        aria-current={current(pathname === `/country/${iso}`)}
                      >
                        {deepDiveCountries[iso][locale]}
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
              <li>{disabledItem(t('nav.civilizations'))}</li>
              <li>{disabledItem(t('nav.compare'))}</li>
              <li>
                <Link
                  href={`/deep-time${query}`}
                  className={navLink}
                  aria-current={current(isDeep)}
                >
                  {t('nav.deepTime')}
                </Link>
              </li>
            </ul>
          </nav>
          <div className="mt-3">{focusChips}</div>
        </div>
      ) : null}
    </header>
  );
}
