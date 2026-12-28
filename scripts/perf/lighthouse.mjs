// Lighthouse (mobile + desktop) on the phase-14 pages: performance, accessibility, best
// practices and SEO must each be >= 90. Usage:
//   node scripts/perf/lighthouse.mjs [baseUrl] [--out dir]
// baseUrl defaults to http://localhost:3000 (run `npm run build && npm start` first); pass the
// Netlify Deploy Preview URL to measure the deployed site. Reports go to docs/lighthouse/<host>/.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const base = (args.find((a) => /^https?:/.test(a)) ?? 'http://localhost:3000').replace(/\/$/, '');
const outRoot = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'docs/lighthouse';
const out = path.join(outRoot, new URL(base).host.replace(/[:]/g, '_'));
fs.mkdirSync(out, { recursive: true });

export const PAGES = {
  'world-en': '/en',
  'world-ar': '/ar',
  'country-egy': '/en/country/egy?t=632',
  'deep-time': '/en/deep-time?t=-66Ma',
};
const CATS = ['performance', 'accessibility', 'best-practices', 'seo'];
const chrome = process.env.CHROME_PATH;

const rows = [];
let failed = false;
for (const [name, p] of Object.entries(PAGES)) {
  for (const form of ['mobile', 'desktop']) {
    const file = path.join(out, `${name}-${form}`);
    const flags = [
      '-y',
      'lighthouse@12',
      base + p,
      `--only-categories=${CATS.join(',')}`,
      '--output=json',
      '--output=html',
      `--output-path=${file}`,
      '--quiet',
      '--chrome-flags=--headless=new --no-sandbox',
      ...(form === 'desktop' ? ['--preset=desktop'] : []),
    ];
    execFileSync('npx', flags, {
      stdio: 'inherit',
      shell: process.platform === 'win32',
      env: { ...process.env, ...(chrome ? { CHROME_PATH: chrome } : {}) },
    });
    const r = JSON.parse(fs.readFileSync(file + '.report.json', 'utf8'));
    const scores = Object.fromEntries(
      CATS.map((c) => [c, Math.round((r.categories[c]?.score ?? 0) * 100)]),
    );
    if (Object.values(scores).some((s) => s < 90)) failed = true;
    rows.push({ page: name, form, ...scores });
    console.log(name, form, JSON.stringify(scores));
  }
}
fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(rows, null, 1) + '\n');
console.table(rows);
if (failed) process.exitCode = 1;
