import type { Locale } from '@/i18n/routing';
import arCatalog from '@/messages/ar.json';
import enMessages from '@/messages/en.json';
import type { CountForms, LocalizedText } from './text';

/**
 * One source of truth for UI strings:
 * - messages/en.json: the English source (plain nested strings).
 * - messages/ar.json: the same keys; each leaf is { en, ar, reviewed, notes? }.
 * next-intl gets the Arabic projection (arMessages). Code that renders both languages
 * at once, or runs outside React, reads strings with ui()/uiText()/countForms().
 */
export interface ArLeaf {
  en: string;
  ar: string;
  reviewed: boolean;
  notes?: string;
}

type Tree = { [key: string]: unknown };

function isArLeaf(v: unknown): v is ArLeaf {
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof (v as ArLeaf).ar === 'string' &&
    typeof (v as ArLeaf).en === 'string'
  );
}

function lookup(tree: Tree, key: string): unknown {
  let node: unknown = tree;
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null) return undefined;
    node = (node as Tree)[part];
  }
  return node;
}

/** The Arabic messages in the shape next-intl expects (key -> Arabic string). */
export function projectArabic(tree: Tree): Tree {
  const out: Tree = {};
  for (const [k, v] of Object.entries(tree)) {
    if (isArLeaf(v)) out[k] = v.ar;
    else if (typeof v === 'object' && v !== null) out[k] = projectArabic(v as Tree);
  }
  return out;
}

export const arMessages = projectArabic(arCatalog as Tree);
export const enMessagesTree = enMessages as Tree;

/** A UI string in both languages. Throws for an unknown key so a typo fails the build. */
export function ui(key: string): LocalizedText {
  const en = lookup(enMessagesTree, key);
  const leaf = lookup(arCatalog as Tree, key);
  if (typeof en !== 'string' || !isArLeaf(leaf)) throw new Error(`Unknown UI string: ${key}`);
  return { en, ar: leaf.ar };
}

/** A UI string in one language, with {name} placeholders filled in. */
export function uiText(
  key: string,
  locale: Locale,
  values: Record<string, string | number> = {},
): string {
  return ui(key)[locale].replace(/\{(\w+)\}/g, (m, name: string) =>
    name in values ? String(values[name]) : m,
  );
}

const CATEGORIES = ['zero', 'one', 'two', 'few', 'many', 'other'] as const;

/** Plural forms stored as key.zero … key.other (CLDR categories). */
export function countForms(key: string): CountForms {
  const forms = Object.fromEntries(CATEGORIES.map((c) => [c, ui(`${key}.${c}`)])) as Record<
    (typeof CATEGORIES)[number],
    LocalizedText
  >;
  return {
    en: { one: forms.one.en, other: forms.other.en },
    ar: {
      zero: forms.zero.ar,
      one: forms.one.ar,
      two: forms.two.ar,
      few: forms.few.ar,
      many: forms.many.ar,
      other: forms.other.ar,
    },
  };
}
