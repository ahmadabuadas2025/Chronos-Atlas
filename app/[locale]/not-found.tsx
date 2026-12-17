import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

export default function NotFound() {
  const t = useTranslations();
  return (
    <main className="grid min-h-dvh place-items-center p-8 text-center">
      <div>
        <p className="font-display text-3xl text-gold">{t('noData')}</p>
        <p className="mt-2">{t('country.notFound')}</p>
        <Link
          href="/"
          className="mt-4 inline-flex min-h-11 items-center text-gold-bright underline"
        >
          {t('nav.world')}
        </Link>
      </div>
    </main>
  );
}
