import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AppShell } from '@/components/shell/AppShell';
import type { Locale } from '@/i18n/routing';
import { deepDiveCountries, isCountryIso } from '@/lib/countries';
import { initialStateFrom, type SearchParamsRecord } from '@/lib/url/server';

export default async function CountryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; iso: string }>;
  searchParams: Promise<SearchParamsRecord>;
}) {
  const { locale, iso } = await params;
  setRequestLocale(locale);
  const key = iso.toLowerCase();
  if (!isCountryIso(key)) notFound();
  const t = await getTranslations('country');
  return (
    <AppShell
      initialState={await initialStateFrom(searchParams)}
      title={deepDiveCountries[key][locale as Locale]}
      subtitle={t('title')}
    />
  );
}
