import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AppShell } from '@/components/shell/AppShell';

export default async function WorldPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('nav');
  return <AppShell title={t('world')} />;
}
