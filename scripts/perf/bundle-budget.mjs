// First-load JS per route, gzipped (phase 14 budget). Reads the production build
// (.next/app-build-manifest.json + build-manifest.json): a route's first load = the root main
// chunks + every chunk the route's layouts and page list. The polyfills file is loaded with
// `nomodule`, so browsers that run the app (all ES-module browsers) never download it; it is
// reported apart and not counted (as in `next build`'s First Load JS). Exits 1 when a budgeted
// route is over its budget. Usage: node scripts/perf/bundle-budget.mjs [--json]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const NEXT = process.env.NEXT_DIST_DIR || '.next';
const KB = 1024;
/** Budgets in kB gzipped (owner's target: world and country pages <= 250 kB). */
export const BUDGETS = {
  '/[locale]': 250,
  '/[locale]/country/[iso]': 250,
  '/[locale]/deep-time': 250,
  '/[locale]/methodology': 250,
  '/[locale]/styleguide': 250,
};

const app = JSON.parse(fs.readFileSync(path.join(NEXT, 'app-build-manifest.json'), 'utf8')).pages;
const build = JSON.parse(fs.readFileSync(path.join(NEXT, 'build-manifest.json'), 'utf8'));
const root = [...(build.rootMainFiles ?? [])];

const gz = new Map();
function size(file) {
  if (!gz.has(file)) {
    const buf = fs.readFileSync(path.join(NEXT, file));
    gz.set(file, zlib.gzipSync(buf, { level: 9 }).length);
  }
  return gz.get(file);
}

function chain(route) {
  // /[locale]/country/[iso] -> layouts /[locale]/layout + the page.
  const parts = route.split('/').filter(Boolean);
  const entries = [];
  for (let i = 0; i <= parts.length; i++) {
    const p = '/' + parts.slice(0, i).join('/');
    entries.push((p === '/' ? '' : p) + '/layout');
  }
  entries.push(route + '/page');
  return entries.filter((e) => app[e]);
}

const rows = [];
for (const key of Object.keys(app)) {
  if (!key.endsWith('/page')) continue;
  const route = key.slice(0, -'/page'.length) || '/';
  const files = new Set(root);
  for (const e of chain(route)) for (const f of app[e]) if (f.endsWith('.js')) files.add(f);
  const total = [...files].reduce((s, f) => s + size(f), 0);
  rows.push({ route, kb: +(total / KB).toFixed(1), budget: BUDGETS[route] ?? null });
}
rows.sort((a, b) => b.kb - a.kb);

if (process.argv.includes('--json')) console.log(JSON.stringify(rows, null, 1));
else {
  console.log('First-load JS per route (gzip -9; polyfills, nomodule, not counted):');
  for (const r of rows)
    console.log(
      `  ${r.route.padEnd(28)} ${String(r.kb).padStart(7)} kB` +
        (r.budget ? `  budget ${r.budget} kB ${r.kb <= r.budget ? 'ok' : 'OVER'}` : ''),
    );
}
if (!process.argv.includes('--json'))
  console.log(
    `  (nomodule polyfills: ${(
      (build.polyfillFiles ?? []).reduce((s, f) => s + size(f), 0) / KB
    ).toFixed(1)} kB, legacy browsers only)`,
  );
const over = rows.filter((r) => r.budget && r.kb > r.budget);
if (over.length) {
  console.error(
    `Over budget: ${over.map((r) => `${r.route} ${r.kb} kB > ${r.budget} kB`).join(', ')}`,
  );
  process.exit(1);
}
