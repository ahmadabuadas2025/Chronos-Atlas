// @ts-check
/** Search strings for the seed anchors (shared by match-anchors.mjs and pick-anchors.mjs). */

/** The title without parenthetical notes: "Rice farming at Hemudu (Yangtze)" -> "Rice farming at Hemudu". */
export const queryOf = (/** @type {string} */ t) => t.replace(/\s*\([^)]*\)/g, '').trim();

const TRAILING_VERB =
  /\s+(founded|begins?|rises?|established|emerges?|ends?|collapses?|spreads?|flourishes|built|completed|created|introduced|invented|adopted|opens?|starts?|declared|signed|published|proclaimed|abolished|formed|unified)$/i;

/**
 * A shorter form of a descriptive title, for the third pass: no possessive owner ("Smith's
 * Wealth of Nations" -> "Wealth of Nations"), no "becomes …" ("Akbar becomes Mughal emperor"
 * -> "Akbar"), no trailing "in <Place>" ("Kofun period in Japan") and no trailing verb
 * ("Sasanian Empire founded").
 */
export const simplify = (/** @type {string} */ t) =>
  queryOf(t)
    .replace(/^[A-Z][\w-]*'s\s+/, '')
    .replace(/\s+becomes?\b.*$/, '')
    .replace(/\s+in\s+[A-Z][\w\s-]*$/, '')
    .replace(TRAILING_VERB, '')
    .trim();
