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
  // Never in a server function: the raw downloads (data/raw, ~500 MB, gitignored), the detail
  // border files (public/data/geo/lod1, lod2, morph: 23k files, served to the browser from the
  // CDN), overlay packs and docs. Without this, the file reads in /review and the map pictures
  // pull in whole folders.
  outputFileTracingExcludes: {
    '**': [
      './data/raw/**/*',
      './public/data/geo/lod1/**/*',
      './public/data/geo/lod2/**/*',
      './public/data/geo/morph/**/*',
      './public/data/overlays/**/*',
      './docs/**/*',
    ],
  },
  outputFileTracingIncludes: {
    // Map pictures read the land, rivers, country outlines and (without DATA_CDN_URL) the
    // world-zoom border files (lod0, ~14 MB) from public/ at request time; on Netlify public/ is
    // served by the CDN, not the function, so they are packed into the function as well.
    '/api/poster/[...key]': [
      './public/data/base/*.json',
      './public/data/countries/*.json',
      './public/data/geo/manifest.json',
      './public/data/geo/lod0/*.json',
    ],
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
    DEEP_TIME_SCENES: process.env.DEEP_TIME_SCENES ?? (dev ? '1' : '0'),
    // Object storage for the border and overlay files (lib/data/cdn.ts); empty = public/data.
    DATA_CDN_URL: process.env.DATA_CDN_URL ?? '',
    ATLAS_DEPLOYED: deployment.deployed ? '1' : '',
    ATLAS_DEPLOY_ENV: deployment.env,
    ATLAS_DEPLOY_URL: deployment.url,
  },
};

export default withNextIntl(nextConfig);
