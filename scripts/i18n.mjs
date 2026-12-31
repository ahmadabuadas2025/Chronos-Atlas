// @ts-check
/**
 * Arabic review workflow.
 *
 *   npm run i18n          sync messages/ar.json with messages/en.json and rewrite docs/arabic-review.md
 *                         (UI strings, plus every localized field of every table in data/)
 *   npm run i18n -- --check   fail (exit 1) if either file is out of date (used in CI and tests)
 *
 * messages/en.json is the English source. messages/ar.json mirrors its keys; each leaf is
 * { en, ar, reviewed, notes? }. When an English source changes, sync copies the new English in
 * and sets reviewed back to false, so the Arabic is checked again.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PATHS = {
  en: join(ROOT, 'messages', 'en.json'),
  ar: join(ROOT, 'messages', 'ar.json'),
  data: join(ROOT, 'data'),
  review: join(ROOT, 'docs', 'arabic-review.md'),
  // The Arabic strings only (key -> Arabic), what the app ships: no English copy, review flags
  // or notes in the browser bundle (phase 14 budget).
  arStrings: join(ROOT, 'messages', 'ar.strings.json'),
  // What the browser gets: both catalogs without the namespaces only server pages use
  // (SERVER_NAMESPACES); the server reads en.json and ar.strings.json whole.
  clientEn: join(ROOT, 'messages', 'client.en.json'),
  clientAr: join(ROOT, 'messages', 'client.ar.json'),
};

/** Namespaces used only by server pages and routes (never by a client component). */
export const SERVER_NAMESPACES = ['methodology', 'styleguide', 'review', 'seo'];

/** @param {Record<string, unknown>} tree */
export const clientPart = (tree) =>
  Object.fromEntries(Object.entries(tree).filter(([k]) => !SERVER_NAMESPACES.includes(k)));

/** The Arabic catalog's strings, in the same tree shape. */
export function arabicStrings(node) {
  if (isArLeaf(node)) return node.ar;
  return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, arabicStrings(v)]));
}

/** @typedef {{ en: string; ar: string; reviewed: boolean; notes?: string }} ArLeaf */

/** @param {unknown} v @returns {v is ArLeaf} */
export function isArLeaf(v) {
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof (/** @type {any} */ (v).ar) === 'string' &&
    typeof (/** @type {any} */ (v).en) === 'string'
  );
}

/**
 * Flatten nested messages to dotted keys.
 * @template T
 * @param {Record<string, unknown>} node
 * @param {(v: unknown) => v is T} isLeaf
 * @param {string} [prefix]
 * @returns {Map<string, T>}
 */
export function flatten(node, isLeaf, prefix = '', out = new Map()) {
  for (const [k, v] of Object.entries(node)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (isLeaf(v)) out.set(key, v);
    else if (typeof v === 'object' && v !== null)
      flatten(/** @type {Record<string, unknown>} */ (v), isLeaf, key, out);
  }
  return out;
}

/** @param {unknown} v @returns {v is string} */
const isString = (v) => typeof v === 'string';

/** @param {Record<string, any>} obj @param {string} key @param {unknown} value */
function setPath(obj, key, value) {
  const parts = key.split('.');
  let node = obj;
  for (const p of parts.slice(0, -1)) node = node[p] ??= {};
  node[/** @type {string} */ (parts.at(-1))] = value;
}

/**
 * Rebuild ar.json in en.json's key order. Returns the new object and what changed.
 * @param {Record<string, unknown>} en
 * @param {Record<string, unknown>} ar
 */
export function syncArabic(en, ar) {
  const enFlat = flatten(en, isString);
  const arFlat = flatten(ar, isArLeaf);
  /** @type {Record<string, unknown>} */
  const next = {};
  const changes = { added: /** @type {string[]} */ ([]), stale: /** @type {string[]} */ ([]) };
  for (const [key, english] of enFlat) {
    const old = arFlat.get(key);
    if (!old) {
      changes.added.push(key);
      setPath(next, key, { en: english, ar: '', reviewed: false, notes: 'Needs translation.' });
    } else if (old.en !== english) {
      changes.stale.push(key);
      setPath(next, key, {
        ...old,
        en: english,
        reviewed: false,
        notes: `English changed (was: "${old.en}").`,
      });
    } else {
      setPath(next, key, old);
    }
  }
  const removed = [...arFlat.keys()].filter((k) => !enFlat.has(k));
  return { next, changes: { ...changes, removed } };
}

/** @param {string} s */
const cell = (s) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');

/** Tables in data/ whose records carry localized text, in review order. */
export const DATA_TABLES = [
  'events',
  'figures',
  'sacred_sequence',
  'documents',
  'polities',
  'country_periods',
  'historical_capitals',
  'images',
  'stories',
  'deep_time_stages',
  'deep_time_effects',
  'early_cultures',
  'civilizations_overview',
  'scripture_cards',
];

/** @typedef {{ en: string; ar: string | null; ar_reviewed: boolean }} DataText */

/** @param {unknown} v @returns {v is DataText} */
const isDataText = (v) =>
  typeof v === 'object' &&
  v !== null &&
  typeof (/** @type {any} */ (v).ar_reviewed) === 'boolean' &&
  typeof (/** @type {any} */ (v).en) === 'string' &&
  (typeof (/** @type {any} */ (v).ar) === 'string' || /** @type {any} */ (v).ar === null);

/**
 * Every localized field of every record, keyed "table/id field.path".
 * @param {Record<string, any[]>} tables
 * @returns {[string, DataText][]}
 */
export function dataTexts(tables) {
  /** @type {[string, DataText][]} */
  const out = [];
  for (const name of DATA_TABLES) {
    for (const r of tables[name] ?? []) {
      for (const [path, v] of flatten(r, isDataText)) out.push([name + '/' + r.id + ' ' + path, v]);
    }
  }
  return out;
}

/**
 * @param {Record<string, unknown>} ar
 * @param {[string, DataText][]} data
 */
export function renderReviewSheet(ar, data) {
  const ui = [...flatten(ar, isArLeaf)];
  const uiDone = ui.filter(([, v]) => v.reviewed).length;
  const dataDone = data.filter(([, v]) => v.ar_reviewed).length;

  const lines = [
    '# Arabic review sheet',
    '',
    '<!-- Generated by `npm run i18n` from messages/ar.json and data/*.json. Do not edit by hand. -->',
    '',
    'How to review: edit the Arabic in `messages/ar.json` (UI) or the record in `data/<table>.json` (data),',
    'set `"reviewed": true` (UI) or `"ar_reviewed": true` (data), add `notes` if useful, then run',
    '`npm run i18n` to regenerate this sheet. If an English source later changes, `npm run i18n`',
    'sets the entry back to unreviewed.',
    '',
    `- UI strings: ${uiDone} of ${ui.length} reviewed`,
    `- Data strings: ${dataDone} of ${data.length} reviewed`,
    '',
    '## UI strings (messages/ar.json)',
    '',
    '| key | English | Arabic | notes |',
    '| --- | --- | --- | --- |',
    ...ui.map(
      ([key, v]) =>
        `| \`${key}\` | ${cell(v.en)} | ${cell(v.ar) || '**MISSING**'} | ${cell(
          [v.reviewed ? 'Reviewed.' : '', v.notes ?? ''].filter(Boolean).join(' '),
        )} |`,
    ),
    '',
    '## Data strings (data/*.json; key = table/id field)',
    '',
    '| key | English | Arabic | notes |',
    '| --- | --- | --- | --- |',
    ...data.map(
      ([key, v]) =>
        `| \`${key}\` | ${cell(v.en)} | ${cell(v.ar ?? '') || '**MISSING**'} | ${cell(
          v.ar_reviewed ? 'Reviewed.' : '',
        )} |`,
    ),
    '',
  ];
  return lines.join('\n');
}

/** @param {string} path */
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
/** @param {unknown} v */
const json = (v) => JSON.stringify(v, null, 2) + '\n';
/** @param {string} path */
const readText = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');

export function run({ check = false } = {}) {
  const en = readJson(PATHS.en);
  const ar = readJson(PATHS.ar);
  const { next, changes } = syncArabic(en, ar);
  const tables = Object.fromEntries(
    DATA_TABLES.map((t) => [t, readJson(join(PATHS.data, t + '.json'))]),
  );
  const sheet = renderReviewSheet(next, dataTexts(tables));
  const arText = json(next);
  const strings = arabicStrings(next);
  const stringsText = json(strings);
  const clientEnText = json(clientPart(en));
  const clientArText = json(clientPart(strings));

  let current = { ar: '', review: '', strings: '', clientEn: '', clientAr: '' };
  try {
    current = {
      ar: readText(PATHS.ar),
      review: readText(PATHS.review),
      strings: readText(PATHS.arStrings),
      clientEn: readText(PATHS.clientEn),
      clientAr: readText(PATHS.clientAr),
    };
  } catch {
    // review sheet or strings not generated yet
  }
  const outdated =
    current.ar !== arText ||
    current.review !== sheet ||
    current.strings !== stringsText ||
    current.clientEn !== clientEnText ||
    current.clientAr !== clientArText;
  if (check) return { outdated, changes };
  writeFileSync(PATHS.ar, arText);
  writeFileSync(PATHS.review, sheet);
  writeFileSync(PATHS.arStrings, stringsText);
  writeFileSync(PATHS.clientEn, clientEnText);
  writeFileSync(PATHS.clientAr, clientArText);
  return { outdated, changes };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const check = process.argv.includes('--check');
  const { outdated, changes } = run({ check });
  const summary = `added ${changes.added.length}, English changed ${changes.stale.length}, removed ${changes.removed.length}`;
  if (check && outdated) {
    console.error(
      `messages/ar.json, messages/ar.strings.json, messages/client.*.json or docs/arabic-review.md is out of date (${summary}). Run: npm run i18n`,
    );
    process.exit(1);
  }
  console.log(check ? 'Arabic catalog is up to date.' : `Synced (${summary}).`);
}
