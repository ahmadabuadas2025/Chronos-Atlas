#!/usr/bin/env node
/**
 * Netlify build command (netlify.toml). Checks what a deployment needs before `npm run build`:
 *
 * - DATA_CDN_URL is set. Without it the prebuild step would download Cliopatria and build the
 *   23,000 border files into public/ (they belong on the data CDN, .github/workflows/data-cdn.yml).
 * - Linux. Next 15 on Windows does not apply outputFileTracingExcludes (backslash paths), so a
 *   Windows build would pack data/raw (~500 MB) and the border files into the server function.
 *   Deploy through Netlify's own builds (git), never `netlify deploy --build` from Windows.
 *
 * After the build: no border files in public/ (nothing large published by mistake).
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const fail = (msg) => {
  console.error(`netlify-build: ${msg}`);
  process.exit(1);
};

if (process.platform === 'win32')
  fail('build on Linux (Netlify CI). See the comment in scripts/deploy/netlify-build.mjs.');
if (!/^https:\/\//.test(process.env.DATA_CDN_URL ?? ''))
  fail(
    'set DATA_CDN_URL (https origin of the R2 bucket) in Netlify: Site configuration > Environment variables, for Production and Deploy Previews.',
  );

console.log(
  `netlify-build: context ${process.env.CONTEXT ?? '?'}, data from ${process.env.DATA_CDN_URL}`,
);
const r = spawnSync('npm', ['run', 'build'], { stdio: 'inherit', shell: true });
if (r.status !== 0) process.exit(r.status ?? 1);
if (existsSync('public/data/geo'))
  fail('public/data/geo exists after the build; it must come from DATA_CDN_URL.');
