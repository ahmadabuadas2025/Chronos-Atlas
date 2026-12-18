/**
 * Data flags, fixed at build time (next.config.ts inlines them).
 *
 * ENABLE_ALTHURAYYA: show al-Thurayya routes and places (and credit them). On by default in
 * development; in a production build only when ENABLE_ALTHURAYYA=1, until the maintainers
 * confirm that public reuse is allowed (docs/launch-checklist.md).
 */
export const ENABLE_ALTHURAYYA = process.env.ENABLE_ALTHURAYYA === '1';

/** Dataset ids left out of the app by a flag. */
export const DISABLED_SOURCES: ReadonlySet<string> = new Set(
  ENABLE_ALTHURAYYA ? [] : ['althurayya'],
);
