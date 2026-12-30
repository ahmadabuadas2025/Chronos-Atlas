import type { Locale } from '@/i18n/routing';
import arStrings from '@/messages/ar.strings.json';
import enMessages from '@/messages/en.json';
import { arMessages, enMessagesTree } from './catalog';

type Tree = Record<string, unknown>;

/**
 * Server code only (it holds the whole catalogs): next-intl's messages on the server, where
 * pages also read the methodology, styleguide, review and seo namespaces the browser never gets.
 */
export function serverMessages(locale: Locale): Tree {
  return locale === 'ar' ? (arStrings as Tree) : (enMessages as Tree);
}

/** The messages the client provider passes to the browser: the client namespaces only. */
export function clientMessages(locale: Locale): Tree {
  return locale === 'ar' ? arMessages : enMessagesTree;
}
