import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { deploymentFromBuildEnv } from './lib/buildEnv.mjs';

const withNextIntl = createNextIntlPlugin('./i18n/request.ts');

const dev = process.env.NODE_ENV !== 'production';
// Netlify's CONTEXT / URL / DEPLOY_PRIME_URL exist at build time only: bake them in (lib/deploy.ts).
const deployment = deploymentFromBuildEnv(process.env);

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // A second build directory (e.g. for measuring the server bundle while `next dev` uses .next).
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // Trace server files from this project, not from a parent folder that has its own lockfile.
  outputFileTracingRoot: process.cwd(),
  // Open Graph images (app/api/og): HarfBuzz (WASM) and resvg (native) load from node_modules
  // at run time; the fonts and base map files they read are traced into the function.
  serverExternalPackages: ['harfbuzzjs', '@resvg/resvg-js'],
  // Titles, descriptions, canonical and hreflang in <head> for every client, not streamed
  // into <body> (Next 15 streams them for browsers it does not list as "HTML-limited").
  htmlLimitedBots: /.*/,
  // Never in a server function: the raw downloads (data/raw, ~500 MB, gitignored) and the
  // border files (public/data/geo, 23k files), which production reads from DATA_CDN_URL.
  // Without this, the file reads in /review and the map pictures pull in whole folders.
  outputFileTracingExcludes: {
    '**': [
      './data/raw/**/*',
      './public/data/geo/**/*',
      './public/data/overlays/**/*',
      './docs/**/*',
    ],
  },
  outputFileTracingIncludes: {
    // /review reads the data files at request time (admins, read-only in production).
    '/[locale]/review': ['./data/*.json'],
    // Map pictures read the land, rivers and country outlines from public/ at request time;
    // on Netlify public/ is served by the CDN, so they must be in the function as well.
    '/api/poster/[...key]': ['./public/data/base/*.json', './public/data/countries/*.json'],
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
    ATLAS_DEPLOYED: deployment.deployed ? '1' : '',
    ATLAS_DEPLOY_ENV: deployment.env,
    ATLAS_DEPLOY_URL: deployment.url,
  },
};

export default withNextIntl(nextConfig);
