import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ogImageUrl, pageMetadata, timeForTitle } from '@/lib/seo/metadata';
import { getTranslations } from 'next-intl/server';
import { setRequestLocale } from 'next-intl/server';
import { PolityPanel } from '@/components/map/PolityPanel';
import { WorldMap } from '@/components/map/WorldMap';
import { AppShell } from '@/components/shell/AppShell';
import type { Locale } from '@/i18n/routing';
import { deepDiveCountries, isCountryIso } from '@/lib/countries';
import generated from '@/lib/country/countries.generated.json';
import type { CountryInfo } from '@/lib/country/logic';
import { getDataSource } from '@/lib/data/static';
import { initialStateFrom, type SearchParamsRecord } from '@/lib/url/server';

type Generated = Record<
  string,
  { bbox: [number, number, number, number]; capital: { name: string; lon: number; lat: number } }
>;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; iso: string }>;
  searchParams: Promise<SearchParamsRecord>;
}): Promise<Metadata> {
  const { locale: l, iso } = await params;
  const locale = l as Locale;
  const key = iso.toLowerCase();
  if (!isCountryIso(key)) return {};
  const state = await initialStateFrom(searchParams);
  const t = await getTranslations({ locale, namespace: 'seo' });
  const time = timeForTitle(state, locale);
  const country = deepDiveCountries[key][locale];
  return pageMetadata({
    locale,
    path: `/country/${key}`,
    state,
    title: t('countryTitle', { country, time }),
    description: t('countryDescription', { country, time }),
    image: ogImageUrl(locale, 'country', { state, iso: key }),
  });
}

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
  const geo = (generated as unknown as Generated)[key];
  if (!isCountryIso(key) || !geo) notFound();

  const ds = getDataSource();
  const polities = new Map((await ds.getPolities()).map((p) => [p.id, p]));
  const country: CountryInfo = {
    iso: key,
    name: deepDiveCountries[key],
    bbox: geo.bbox,
    capital: geo.capital,
    periods: (await ds.getCountryPeriods(key)).map((p) => ({
      id: p.id,
      polity: p.polity_id,
      name: { en: p.name.en, ar: p.name.ar },
      start: p.valid.start,
      end: p.valid.end,
      certainty: p.certainty,
      coverage: p.coverage,
      languages: (p.polity_id ? (polities.get(p.polity_id)?.languages ?? []) : []).map((l) => ({
        qid: l.qid,
        name: { en: l.name.en, ar: l.name.ar },
      })),
    })),
    population: (await ds.getStats({ metric: 'population', scope: 'country' }))
      .filter((s) => s.scope.id === key && s.at.kind === 'point' && 'year' in s.at.at)
      .map((s): [number, number, CountryInfo['population'][number][2]] => [
        s.at.kind === 'point' && 'year' in s.at.at ? s.at.at.year : 0,
        s.value,
        s.certainty,
      ])
      .sort((a, b) => a[0] - b[0]),
  };

  return (
    <AppShell
      initialState={await initialStateFrom(searchParams)}
      title={deepDiveCountries[key][locale as Locale]}
      country={country}
      stage={<WorldMap />}
      sidebar={<PolityPanel />}
    />
  );
}
