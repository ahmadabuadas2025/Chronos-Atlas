import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AppShell } from '@/components/shell/AppShell';
import type { Locale } from '@/i18n/routing';
import { routing } from '@/i18n/routing';
import { deepDiveCountries, isCountryIso } from '@/lib/countries';

export function generateStaticParams() {
  return routing.locales.flatMap((locale) =>
    Object.keys(deepDiveCountries).map((iso) => ({ locale, iso })),
  );
}

export default async function CountryPage({
  params,
}: {
  params: Promise<{ locale: string; iso: string }>;
}) {
  const { locale, iso } = await params;
  setRequestLocale(locale);
  const key = iso.toLowerCase();
  if (!isCountryIso(key)) notFound();
  const t = await getTranslations('country');
  return <AppShell title={deepDiveCountries[key][locale as Locale]} subtitle={t('title')} />;
}
