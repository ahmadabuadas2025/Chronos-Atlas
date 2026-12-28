import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

const dev = process.env.NODE_ENV !== 'production';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Open Graph images (app/api/og): HarfBuzz (WASM) and resvg (native) load from node_modules
  // at run time; the fonts and base map files they read are traced into the function.
  serverExternalPackages: ['harfbuzzjs', '@resvg/resvg-js'],
  // Titles, descriptions, canonical and hreflang in <head> for every client, not streamed
  // into <body> (Next 15 streams them for browsers it does not list as "HTML-limited").
  htmlLimitedBots: /.*/,
  outputFileTracingIncludes: {
    // /review reads the data files at request time (admins, read-only in production).
    '/[locale]/review': ['./data/*.json'],
    '/api/og': [
      './assets/og-fonts/*.ttf',
      './public/data/base/land-110m.json',
      './public/data/countries/*.json',
      './node_modules/harfbuzzjs/dist/*.wasm',
    ],
  },
  // Data flags (lib/flags.ts), inlined at build time.
  env: {
    ENABLE_ALTHURAYYA: process.env.ENABLE_ALTHURAYYA ?? (dev ? '1' : '0'),
    // Object storage for the border and overlay files (lib/data/cdn.ts); empty = public/data.
    DATA_CDN_URL: process.env.DATA_CDN_URL ?? '',
  },
};

export default withNextIntl(nextConfig);
