import type { Metadata } from 'next';
import { Amiri, Cinzel, Cormorant_Garamond, Reem_Kufi } from 'next/font/google';
import { notFound } from 'next/navigation';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { DigitShaper } from '@/components/shell/DigitShaper';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { cookies } from 'next/headers';
import { DIGITS_COOKIE, digitStyleFrom } from '@/lib/i18n/digitsCookie';
import type { ReactNode } from 'react';
import { dirFor, routing } from '@/i18n/routing';
import { siteUrl } from '@/lib/seo/site';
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
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: t('name'), template: `%s · ${t('name')}` },
    description: t('tagline'),
    applicationName: t('name'),
  };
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
  // The digit setting is read here, so the first paint already uses the chosen digits.
  const digits =
    locale === 'ar' ? digitStyleFrom((await cookies()).get(DIGITS_COOKIE)?.value) : 'arab';

  return (
    <html lang={locale} dir={dirFor(locale)} className={fontVars} data-digits={digits}>
      {digits === 'latn' ? (
        <head>
          {['amiri-400', 'amiri-700', 'reemkufi'].map((f) => (
            <link
              key={f}
              rel="preload"
              href={`/fonts/digits-${f}.woff2`}
              as="font"
              type="font/woff2"
              crossOrigin="anonymous"
            />
          ))}
        </head>
      ) : null}
      <body className="min-h-dvh antialiased">
        <NextIntlClientProvider>
          {children}
          <DigitShaper />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
