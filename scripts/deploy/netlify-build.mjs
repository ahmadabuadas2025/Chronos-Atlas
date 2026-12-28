#!/usr/bin/env node
/**
 * Netlify build command (netlify.toml). The map's border files (public/data/geo, ~23k files)
 * are never built on Netlify (the build needs more memory and time than Netlify's builders have):
 *
 * - DATA_CDN_URL set (Cloudflare R2, .github/workflows/data-cdn.yml): the browser reads them
 *   from there; nothing to do here.
 * - Otherwise: download the archive of this data version from the GitHub Release
 *   geo-<version> (.github/workflows/geo-release.yml), check its SHA-256 and unpack it into
 *   public/data/geo, so Netlify publishes the files with the site and serves them from its CDN.
 *
 * Refuses to run on Windows: Next 15 does not apply outputFileTracingExcludes there
 * (backslash paths), so a Windows build would pack data/raw (~500 MB) and the detail border
 * files into the server function. Deploy through Netlify's builds from git.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const REPO = 'ahmadabuadas2025/Chronos-Atlas';

const fail = (msg) => {
  console.error(`netlify-build: ${msg}`);
  process.exit(1);
};
const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32' });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

if (process.platform === 'win32')
  fail('build on Linux (Netlify CI). See the comment in scripts/deploy/netlify-build.mjs.');

const cdn = process.env.DATA_CDN_URL ?? '';
if (cdn && !/^https:\/\//.test(cdn)) fail(`DATA_CDN_URL must be an https origin (got "${cdn}").`);

if (cdn) {
  console.log(`netlify-build: border files from ${cdn}`);
} else {
  const version = JSON.parse(readFileSync('lib/data/cdn.generated.json', 'utf8')).geo;
  const tag = `geo-${version}`;
  const base = `https://github.com/${REPO}/releases/download/${tag}/${tag}.tar.gz`;
  console.log(`netlify-build: border files from the GitHub Release ${tag}`);
  const get = async (url) => {
    const res = await fetch(url, { redirect: 'follow' });
    if (!res.ok)
      fail(
        `${url}: HTTP ${res.status}. The release for data version ${version} does not exist yet: ` +
          'run the geo-release workflow (GitHub > Actions > geo-release > Run workflow), then redeploy.',
      );
    return Buffer.from(await res.arrayBuffer());
  };
  const archive = await get(base);
  const expected = (await get(`${base}.sha256`)).toString('utf8').trim();
  const actual = createHash('sha256').update(archive).digest('hex');
  if (actual !== expected) fail(`${tag}.tar.gz: SHA-256 ${actual}, expected ${expected}.`);
  rmSync('public/data/geo', { recursive: true, force: true });
  writeFileSync('geo.tar.gz', archive);
  run('tar', ['-xzf', 'geo.tar.gz', '-C', 'public/data']);
  rmSync('geo.tar.gz');
  if (!existsSync('public/data/geo/manifest.json')) fail('the archive has no geo/manifest.json.');
  console.log(
    `netlify-build: ${(archive.length / 1048576).toFixed(1)} MB unpacked into public/data/geo`,
  );
}

console.log(`netlify-build: context ${process.env.CONTEXT ?? '?'}`);
run('npm', ['run', 'build']);
if (cdn && existsSync('public/data/geo'))
  fail('public/data/geo exists after the build although DATA_CDN_URL is set.');
