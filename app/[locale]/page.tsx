import type { Metadata } from 'next';
import { ogImageUrl, pageMetadata, timeForTitle } from '@/lib/seo/metadata';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import { PolityPanel } from '@/components/map/PolityPanel';
import { WorldMap } from '@/components/map/WorldMap';
import { DeepTimeStageSwitch } from '@/components/deepTime/scenes/DeepTimeStageSwitch';
import { AppShell } from '@/components/shell/AppShell';
import { initialStateFrom, type SearchParamsRecord } from '@/lib/url/server';

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParamsRecord>;
}): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const state = await initialStateFrom(searchParams);
  const t = await getTranslations({ locale, namespace: 'seo' });
  const time = timeForTitle(state, locale);
  return pageMetadata({
    locale,
    path: '',
    state,
    title: t('worldTitle', { time }),
    description: t('worldDescription', { time }),
    image: ogImageUrl(locale, 'world', { state }),
  });
}

export default async function WorldPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParamsRecord>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('nav');
  return (
    <AppShell
      initialState={await initialStateFrom(searchParams)}
      title={t('world')}
      stage={
        <DeepTimeStageSwitch>
          <WorldMap />
        </DeepTimeStageSwitch>
      }
      sidebar={<PolityPanel />}
    />
  );
}
