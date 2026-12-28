// @ts-check
/**
 * Versions of the data files served from the CDN (DATA_CDN_URL), so caches never go stale:
 * every file lives under a path that changes whenever its content would.
 *
 * - geo: hash of the border build's inputs (pinned Cliopatria SHA-256, encoding version, the
 *   build scripts). Known without building, so the Netlify build and CI agree.
 * - overlays: hash of the committed public/data/overlays/ files.
 *
 *   node scripts/data/data-version.mjs           write lib/data/cdn.generated.json
 *   node scripts/data/data-version.mjs --check   fail if it is stale (npm run check)
 *   node scripts/data/data-version.mjs --print   print "geo=<v> overlays=<v>" (CI)
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CLIOPATRIA, ROOT } from './cliopatria.mjs';

/** Bump when the compact geometry encoding changes (lib/map/geoCodec.ts). */
export const ENCODING_VERSION = 1;

/**
 * Text as committed (LF): a Windows checkout with core.autocrlf has CRLF in the working copy,
 * and the versions must be the same there, in CI and on Netlify.
 * @param {string} text
 */
const lf = (text) => text.replace(/\r\n/g, '\n');

export function geoVersion() {
  const src = ['build-geo.mjs', 'cliopatria.mjs', 'morph-match.mjs']
    .map((f) => lf(readFileSync(join(ROOT, 'scripts', 'data', f), 'utf8')))
    .join('');
  return createHash('sha256')
    .update(`${CLIOPATRIA.sha256}|${ENCODING_VERSION}|${src}`)
    .digest('hex')
    .slice(0, 16);
}

/** @param {string} dir */
function files(dir) {
  /** @type {string[]} */
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...files(p));
    else out.push(p);
  }
  return out.sort();
}

export function overlaysVersion() {
  const dir = join(ROOT, 'public', 'data', 'overlays');
  const h = createHash('sha256');
  for (const f of files(dir))
    h.update(relative(dir, f).split(sep).join('/'))
      .update('\0')
      .update(/\.(json|txt|md)$/.test(f) ? lf(readFileSync(f, 'utf8')) : readFileSync(f))
      .update('\0');
  return h.digest('hex').slice(0, 16);
}

const OUT = join(ROOT, 'lib', 'data', 'cdn.generated.json');

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const v = { geo: geoVersion(), overlays: overlaysVersion() };
  const text = JSON.stringify(v, null, 2) + '\n';
  if (process.argv.includes('--print')) console.log(`geo=${v.geo} overlays=${v.overlays}`);
  else if (process.argv.includes('--check')) {
    if (!existsSync(OUT) || readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') !== text) {
      console.error('lib/data/cdn.generated.json is stale: run node scripts/data/data-version.mjs');
      process.exit(1);
    }
  } else {
    writeFileSync(OUT, text);
    console.log(`data versions: geo ${v.geo}, overlays ${v.overlays}`);
  }
}
