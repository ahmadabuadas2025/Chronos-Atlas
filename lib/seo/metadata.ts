import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { routing, type Locale } from '@/i18n/routing';
import { formatTime } from '@/lib/time/format';
import { DEFAULT_STATE, serializeUrlState, type UrlState } from '@/lib/url/state';
import { siteUrl } from './site';

/** A page's path below the locale ('' for the world map, '/country/egy', '/deep-time'…). */
export type PagePath = string;

/** The URL of a page in one locale, with the moment and focus (defaults omitted). */
export function pageUrl(locale: Locale, path: PagePath, state?: Pick<UrlState, 'time' | 'focus'>) {
  const qs = state ? serializeUrlState({ time: state.time, focus: state.focus }) : '';
  return `${siteUrl()}/${locale}${path}${qs ? `?${qs}` : ''}`;
}

/** The query for the OG image of a page (app/api/og/route.tsx). */
export function ogImageUrl(
  locale: Locale,
  kind: 'world' | 'country' | 'deep-time' | 'page',
  extra: { state?: Pick<UrlState, 'time' | 'focus'>; iso?: string; title?: string } = {},
) {
  const q = new URLSearchParams(extra.state ? serializeUrlState(extra.state) : '');
  q.set('locale', locale);
  q.set('kind', kind);
  if (extra.iso) q.set('iso', extra.iso);
  if (extra.title) q.set('title', extra.title);
  return `${siteUrl()}/api/og?${q.toString()}`;
}

/**
 * Metadata for a page: title and description, the canonical URL (with `t` and `focus`, so each
 * moment is its own page), hreflang links for both languages and x-default, Open Graph and
 * Twitter cards with the page's generated image.
 */
export function pageMetadata({
  locale,
  path,
  state,
  title,
  description,
  image,
  noindex = false,
}: {
  locale: Locale;
  path: PagePath;
  state?: Pick<UrlState, 'time' | 'focus'>;
  title: string;
  description: string;
  image: string;
  noindex?: boolean;
}): Metadata {
  const canonical = pageUrl(locale, path, state);
  const languages = Object.fromEntries([
    ...routing.locales.map((l) => [l, pageUrl(l, path, state)]),
    ['x-default', pageUrl(routing.defaultLocale, path, state)],
  ]);
  return {
    title,
    description,
    alternates: { canonical, languages },
    openGraph: {
      type: 'website',
      url: canonical,
      title,
      description,
      siteName: locale === 'ar' ? undefined : 'Chronos Atlas',
      locale: locale === 'ar' ? 'ar_AR' : 'en_US',
      alternateLocale: locale === 'ar' ? ['en_US'] : ['ar_AR'],
      images: [{ url: image, width: 1200, height: 630, alt: title }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

/** "632 CE" / "632 CE · 10–11 AH" in Islamic focus, for titles. */
export function timeForTitle(state: Pick<UrlState, 'time' | 'focus'>, locale: Locale) {
  return formatTime(state.time, locale, { hijri: state.focus === 'islam' });
}

/** The site name in a locale (titles use the layout's "%s · name" template). */
export async function siteName(locale: Locale) {
  const t = await getTranslations({ locale, namespace: 'app' });
  return t('name');
}

export { DEFAULT_STATE };
