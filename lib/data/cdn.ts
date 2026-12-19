import versions from './cdn.generated.json';

/**
 * Where the big generated data files come from. Locally (DATA_CDN_URL unset) they are built
 * into public/data/ by `predev`/`prebuild`. Deployed, DATA_CDN_URL (inlined by next.config.ts)
 * points at the object storage CI fills (.github/workflows/data-cdn.yml), and every path
 * carries the version of its content (scripts/data/data-version.mjs), so a CDN or browser
 * cache can keep a file forever: new data means a new path.
 */
const CDN = (process.env.DATA_CDN_URL ?? '').replace(/\/+$/, '');

export const DATA_VERSIONS = versions;
export const GEO_BASE = CDN ? `${CDN}/geo/${versions.geo}` : '/data/geo';
export const OVERLAY_BASE = CDN ? `${CDN}/overlays/${versions.overlays}` : '/data/overlays';
