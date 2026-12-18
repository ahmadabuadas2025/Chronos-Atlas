import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PolityPanel } from '@/components/map/PolityPanel';
import { WorldMap } from '@/components/map/WorldMap';
import { AppShell } from '@/components/shell/AppShell';
import { initialStateFrom, type SearchParamsRecord } from '@/lib/url/server';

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
      stage={<WorldMap />}
      sidebar={<PolityPanel />}
    />
  );
}
