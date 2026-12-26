/**
 * Search normalization for Arabic and Latin text (pure, client-safe).
 *
 * Arabic: alef forms (hamza above/below, madda, wasla) become bare alef, ta marbuta becomes ha,
 * alef maqsura becomes ya, the hamza seats (waw/ya with hamza) lose the hamza, diacritics
 * (tashkil, superscript alef, Qur'anic marks) and tatweel are removed, and Arabic-Indic digits
 * become ASCII digits.
 * Latin: lower case, accents and transliteration marks removed (ḥ ṣ ā ġ ṯ ʿ ʾ …), so
 * "Baġdād" = "Bagdad".
 *
 * `skeleton()` reduces either script to a shared consonant skeleton (vowels, alef/waw/ya,
 * ʿayn and hamza dropped; kh/gh/sh/th/dh and q/k folded; doubled letters merged; a leading
 * article removed), so a Latin transliteration finds the Arabic name and the reverse:
 * "al-Qahira" and the Arabic for Cairo both give "khr".
 *
 * Code points are written as numbers: no Arabic literals in code (catalog.test.ts).
 */

/** Arabic code point → replacement code point (0 = delete). */
const AR_MAP = new Map<number, number>([
  [0x0622, 0x0627], // alef with madda → alef
  [0x0623, 0x0627], // alef with hamza above → alef
  [0x0625, 0x0627], // alef with hamza below → alef
  [0x0671, 0x0627], // alef wasla → alef
  [0x0629, 0x0647], // ta marbuta → ha
  [0x0649, 0x064a], // alef maqsura → ya
  [0x0624, 0x0648], // waw with hamza → waw
  [0x0626, 0x064a], // ya with hamza → ya
  [0x06cc, 0x064a], // Farsi ya → ya
  [0x06a9, 0x0643], // keheh → kaf
  [0x0640, 0], // tatweel
  [0x0670, 0], // superscript alef
]);

const isArabicMark = (cp: number) =>
  (cp >= 0x064b && cp <= 0x065f) || // fathatan … wavy hamza below (tashkil)
  (cp >= 0x0610 && cp <= 0x061a) || // Qur'anic honorific signs
  (cp >= 0x06d6 && cp <= 0x06ed); // Qur'anic annotation marks

const ARABIC_INDIC_ZERO = 0x0660;
const EXT_ARABIC_INDIC_ZERO = 0x06f0;

/** Arabic folding (see the module comment). Non-Arabic characters pass through. */
export function normalizeArabic(s: string): string {
  let out = '';
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    if (isArabicMark(cp)) continue;
    if (cp >= ARABIC_INDIC_ZERO && cp <= ARABIC_INDIC_ZERO + 9) {
      out += String(cp - ARABIC_INDIC_ZERO);
      continue;
    }
    if (cp >= EXT_ARABIC_INDIC_ZERO && cp <= EXT_ARABIC_INDIC_ZERO + 9) {
      out += String(cp - EXT_ARABIC_INDIC_ZERO);
      continue;
    }
    const m = AR_MAP.get(cp);
    if (m === 0) continue;
    out += m ? String.fromCodePoint(m) : ch;
  }
  return out;
}

/** Latin letters that do not decompose under NFD. */
const LATIN_EXTRA: Record<string, string> = {
  ı: 'i',
  ø: 'o',
  æ: 'ae',
  œ: 'oe',
  ß: 'ss',
  đ: 'd',
  ð: 'd',
  ł: 'l',
  þ: 'th',
};

/** ʿayn, hamza and apostrophes used in transliteration. */
const TRANSLIT_MARKS = /[ʿʾʻʼ'’‘`´]/g;

/**
 * The text used for direct matching: Arabic folded, Latin lower-cased without accents or
 * transliteration marks, punctuation turned into single spaces.
 */
export function normalizeText(s: string): string {
  return normalizeArabic(s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[ıøæœßđðłþ]/g, (c) => LATIN_EXTRA[c] ?? c)
    .replace(TRANSLIT_MARKS, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Arabic letter → skeleton class ('' = dropped). */
const AR_SKELETON = new Map<number, string>([
  [0x0627, ''], // alef
  [0x0621, ''], // hamza
  [0x0628, 'b'],
  [0x062a, 't'],
  [0x062b, 't'], // tha (th)
  [0x062c, 'j'],
  [0x062d, 'h'],
  [0x062e, 'k'], // kha (kh, ḫ, x)
  [0x062f, 'd'],
  [0x0630, 'd'], // dhal (dh, ḏ)
  [0x0631, 'r'],
  [0x0632, 'z'],
  [0x0633, 's'],
  [0x0634, 's'], // shin (sh, š)
  [0x0635, 's'],
  [0x0636, 'd'],
  [0x0637, 't'],
  [0x0638, 'z'],
  [0x0639, ''], // ʿayn
  [0x063a, 'g'], // ghayn (gh, ġ)
  [0x0641, 'f'],
  [0x0642, 'k'], // qaf (q, k: Qayrawan / Kairouan)
  [0x0643, 'k'],
  [0x0644, 'l'],
  [0x0645, 'm'],
  [0x0646, 'n'],
  [0x0647, 'h'],
  [0x0648, ''], // waw (vowel or consonant: dropped like Latin w/u/o)
  [0x064a, ''], // ya
]);

const ALIF = 0x0627;
const LAM = 0x0644;

function arabicSkeletonWord(word: string): string {
  const cps = [...normalizeArabic(word)].map((c) => c.codePointAt(0)!);
  // A final ta marbuta (now ha) is silent in transliteration (Madina, Makka).
  if (cps.length > 2 && cps[cps.length - 1] === 0x0647) cps.pop();
  // The article.
  if (cps.length > 3 && cps[0] === ALIF && cps[1] === LAM) cps.splice(0, 2);
  return cps.map((cp) => AR_SKELETON.get(cp) ?? '').join('');
}

function latinSkeletonWord(word: string): string {
  let w = word.replace(/^(al|el)(?=[a-z]{3})/, ''); // "al" glued after hyphen removal
  w = w
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/sh/g, 's')
    .replace(/ch/g, 'k')
    .replace(/th/g, 't')
    .replace(/dh/g, 'd')
    .replace(/dj/g, 'j')
    .replace(/ph/g, 'f')
    .replace(/[qcx]/g, 'k')
    .replace(/p/g, 'b')
    .replace(/v/g, 'f')
    .replace(/[aeiouyw]/g, '');
  return w;
}

const collapse = (s: string) => s.replace(/(.)\1+/g, '$1');

const isArabicLetter = (cp: number) => cp >= 0x0600 && cp <= 0x06ff;

/**
 * Consonant skeleton of a name, in either script (see the module comment). Words are joined;
 * an article ("al-", "el-", or the Arabic one) at the start of a word is dropped.
 */
export function skeleton(s: string): string {
  const words = normalizeArabic(s)
    .replace(/\b(al|el|ad|an|ar|as|at|az|ash)[-‐](?=\S)/giu, '')
    .split(/[\s\-‐]+/u)
    .filter((w) => w && !/^(al|el)$/i.test(w));
  return collapse(
    words
      .map((w) => {
        const cp = w.codePointAt(0)!;
        return isArabicLetter(cp) ? arabicSkeletonWord(w) : latinSkeletonWord(normalizeText(w));
      })
      .join(''),
  );
}
