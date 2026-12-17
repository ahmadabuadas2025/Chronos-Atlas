import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AppShell } from '@/components/shell/AppShell';
import { initialStateFrom, type SearchParamsRecord } from '@/lib/url/server';

export default async function DeepTimePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParamsRecord>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('deepTime');
  return (
    <AppShell
      initialState={await initialStateFrom(searchParams)}
      title={t('title')}
      subtitle={t('subtitle')}
    />
  );
}
