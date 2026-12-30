import { reportsEnabled } from '@/lib/report/handler';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { clientMessages } from '@/lib/i18n/catalog.server';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { DigitShaper } from '@/components/shell/DigitShaper';
import { LateFonts } from '@/components/shell/LateFonts';
import { ErrorReporting } from '@/components/shell/ErrorReporting';
import { Analytics } from '@/components/shell/Analytics';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { cookies } from 'next/headers';
import { DIGITS_COOKIE, digitStyleFrom } from '@/lib/i18n/digitsCookie';
import type { ReactNode } from 'react';
import { dirFor, routing } from '@/i18n/routing';
import { siteUrl } from '@/lib/seo/site';
import fonts from '@/lib/fonts/files.generated.json';
import '../globals.css';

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

  // Self-hosted fonts (scripts/fonts/fetch-web-fonts.mjs): the two faces this language needs
  // for its first paint are inlined and preloaded; every other face (fonts.css) comes after
  // the page has loaded (LateFonts), shown meanwhile in size-adjusted fallbacks.
  const preload = fonts.preload[locale];
  const critical = fonts.critical[locale];
  // The digit setting is read here, so the first paint already uses the chosen digits.
  const digits =
    locale === 'ar' ? digitStyleFrom((await cookies()).get(DIGITS_COOKIE)?.value) : 'arab';

  return (
    <html
      lang={locale}
      dir={dirFor(locale)}
      data-digits={digits}
      // "Report an error" buttons show when the server can file reports (lib/report/handler.ts).
      data-error-reports={reportsEnabled() ? '1' : undefined}
      // Browser extensions (Grammarly: data-grammarly-*) add attributes to <html> before React
      // hydrates. This ignores attribute differences on <html> itself only (one level deep);
      // lang, dir and data-digits still come from the server HTML (e2e/first-paint.spec.ts).
      suppressHydrationWarning
    >
      <head>
        {/* Generated at build from our own font list (no user input). */}
        <style dangerouslySetInnerHTML={{ __html: critical }} />
        <noscript>
          {/* Without JS (LateFonts never runs): every face, from the public folder. */}
          {/* eslint-disable-next-line @next/next/no-css-tags */}
          <link rel="stylesheet" href="/fonts/web/fonts.css" />
        </noscript>
        {preload.map((f) => (
          <link
            key={f}
            rel="preload"
            href={`/fonts/web/${f}.woff2`}
            as="font"
            type="font/woff2"
            crossOrigin="anonymous"
          />
        ))}
        {digits === 'latn'
          ? ['amiri-400', 'amiri-700', 'reemkufi'].map((f) => (
              <link
                key={f}
                rel="preload"
                href={`/fonts/digits-${f}.woff2`}
                as="font"
                type="font/woff2"
                crossOrigin="anonymous"
              />
            ))
          : null}
        <Analytics />
      </head>
      {/* Browser extensions (e.g. Grammarly: data-gr-ext-installed) add attributes to <body>
          before React hydrates. This ignores attribute differences on this one element only;
          mismatches inside the page are still reported. */}
      <body className="min-h-dvh antialiased" suppressHydrationWarning>
        {/* The browser gets the client namespaces only (lib/i18n/catalog.server.ts). */}
        <NextIntlClientProvider messages={clientMessages(locale)}>
          {children}
          <DigitShaper />
          <LateFonts />
          <ErrorReporting />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
