import type { Metadata } from 'next';
import { Amiri, Cinzel, Cormorant_Garamond, Reem_Kufi } from 'next/font/google';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense, type ReactNode } from 'react';
import { dirFor, routing } from '@/i18n/routing';
import { UrlStateSync } from '@/components/shell/UrlStateSync';
import '../globals.css';

const cinzel = Cinzel({ subsets: ['latin'], variable: '--font-cinzel', display: 'swap' });
const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-cormorant',
  display: 'swap',
});
const reemKufi = Reem_Kufi({ subsets: ['arabic'], variable: '--font-reem-kufi', display: 'swap' });
const amiri = Amiri({
  subsets: ['arabic'],
  weight: ['400', '700'],
  variable: '--font-amiri',
  display: 'swap',
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'app' });
  return { title: t('name'), description: t('tagline') };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const fontVars = [cinzel, cormorant, reemKufi, amiri].map((f) => f.variable).join(' ');

  return (
    <html lang={locale} dir={dirFor(locale)} className={fontVars}>
      <body className="min-h-dvh antialiased">
        <NextIntlClientProvider>
          <Suspense fallback={null}>
            <UrlStateSync />
          </Suspense>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
