import { getTranslations, setRequestLocale } from 'next-intl/server';
import { AppShell } from '@/components/shell/AppShell';

export default async function DeepTimePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('deepTime');
  return <AppShell title={t('title')} subtitle={t('subtitle')} />;
}
