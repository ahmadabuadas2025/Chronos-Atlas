import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import arCatalog from '@/messages/ar.json';
import enMessages from '@/messages/en.json';
// @ts-expect-error: plain JS module (checked with // @ts-check)
import { flatten, isArLeaf, run, SERVER_NAMESPACES, syncArabic } from '../../scripts/i18n.mjs';
import { arMessages, countForms, enMessagesTree, ui, uiText } from './catalog';
import { serverMessages } from './catalog.server';

const isString = (v: unknown): v is string => typeof v === 'string';
const ROOT = join(__dirname, '..', '..');

describe('Arabic catalog (messages/ar.json)', () => {
  const en: Map<string, string> = flatten(enMessages, isString);
  const ar: Map<string, { en: string; ar: string; reviewed: boolean }> = flatten(
    arCatalog,
    isArLeaf,
  );

  it('has exactly the keys of messages/en.json', () => {
    expect([...ar.keys()]).toEqual([...en.keys()]);
  });

  it('keeps the English source next to every Arabic string', () => {
    for (const [key, leaf] of ar) {
      expect(leaf.en, key).toBe(en.get(key));
      expect(leaf.ar.trim(), `${key} is missing its Arabic`).not.toBe('');
      expect(typeof leaf.reviewed, key).toBe('boolean');
    }
  });

  it('is in sync, and docs/arabic-review.md is up to date (run `npm run i18n`)', () => {
    expect(run({ check: true }).outdated).toBe(false);
  });

  it('gives next-intl plain Arabic strings', () => {
    expect((arMessages.app as Record<string, string>).name).toBe('أطلس الزمن');
  });

  it('marks an entry unreviewed when its English source changes', () => {
    const { next, changes } = syncArabic(
      { a: { b: 'New English' }, c: 'Added' },
      { a: { b: { en: 'Old English', ar: 'عربي', reviewed: true } } },
    );
    expect(next.a.b).toMatchObject({ en: 'New English', ar: 'عربي', reviewed: false });
    expect(next.c).toMatchObject({ en: 'Added', ar: '', reviewed: false });
    expect(changes).toMatchObject({ stale: ['a.b'], added: ['c'], removed: [] });
  });
});

describe('catalog helpers', () => {
  it('reads both languages and fills placeholders', () => {
    expect(ui('countries.egy')).toEqual({ en: 'Egypt', ar: 'مصر' });
    expect(uiText('time.ce', 'en', { n: 632 })).toBe('632 CE');
    expect(() => ui('no.such.key')).toThrow();
  });

  it('builds CLDR plural forms', () => {
    expect(countForms('count.sources').ar.two).toBe('مصدران');
  });
});

/** Strip // and /* *\/ comments; Arabic in comments (examples) is fine. */
function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(tsx?|mjs)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe('no Arabic UI copy outside messages/ar.json', () => {
  // text.ts: digit tables; Medallion: the honorific glyphs; validate.ts: honorific patterns it rejects in names.
  const allowed = new Set([
    'lib/i18n/text.ts',
    'components/ui/Medallion.tsx',
    'lib/data/validate.ts',
  ]);
  const ARABIC = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/;

  it('finds no Arabic-script strings in app/, components/, lib/, i18n/', () => {
    const offenders = ['app', 'components', 'lib', 'i18n']
      .flatMap((d) => sourceFiles(join(ROOT, d)))
      .map((f) => relative(ROOT, f).split(sep).join('/'))
      .filter((f) => !allowed.has(f))
      .filter((f) => ARABIC.test(stripComments(readFileSync(join(ROOT, f), 'utf8'))));
    expect(offenders).toEqual([]);
  });
});

describe('client and server catalogs', () => {
  it('the browser gets every namespace but the server-only ones; the server gets all', () => {
    const all = Object.keys(enMessages);
    const client = all.filter((k) => !SERVER_NAMESPACES.includes(k));
    expect(Object.keys(enMessagesTree)).toEqual(client);
    expect(Object.keys(arMessages)).toEqual(client);
    expect(Object.keys(serverMessages('en'))).toEqual(all);
    expect(Object.keys(serverMessages('ar'))).toEqual(all);
    for (const ns of SERVER_NAMESPACES) expect(all).toContain(ns);
    // A server-only key read through the client catalog fails loudly.
    expect(() => ui('methodology.title')).toThrow(/Unknown UI string/);
  });
});
