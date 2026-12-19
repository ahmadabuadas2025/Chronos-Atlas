import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

const dev = process.env.NODE_ENV !== 'production';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Data flags (lib/flags.ts), inlined at build time.
  env: {
    ENABLE_ALTHURAYYA: process.env.ENABLE_ALTHURAYYA ?? (dev ? '1' : '0'),
    // Object storage for the border and overlay files (lib/data/cdn.ts); empty = public/data.
    DATA_CDN_URL: process.env.DATA_CDN_URL ?? '',
  },
};

export default withNextIntl(nextConfig);
