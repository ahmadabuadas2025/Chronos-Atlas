// @ts-check
/**
 * One-time bootstrap of the curated tables: sources, events, figures, documents, images,
 * sacred_sequence. Dates, Arabic labels, QIDs and image licences are fetched from
 * Wikidata/Wikimedia Commons (not typed by hand); summaries are written here.
 *
 *   node scripts/data/bootstrap-curated.mjs           (refuses to overwrite existing files)
 *   node scripts/data/bootstrap-curated.mjs --force
 *
 * After bootstrap, data/*.json is the source of truth: edit those files (or let agents
 * propose records there), not this script. Records added later (e.g. kitos-war, muawiya on
 * 2026-12-18) exist only in data/*.json; rerunning with --force would drop them.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { commons, facts } from './wikidata.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const TODAY = new Date().toISOString().slice(0, 10);
const AGENT = {
  created_by: 'agent',
  agent_model: 'claude-opus-5-5',
  verified_by: null,
  review_status: 'draft',
  updated_at: TODAY,
};
const ACCESSED = 2026;

/** @param {string} en @param {string} ar */
const L = (en, ar) => ({ en, ar, ar_reviewed: false });

// ---------------------------------------------------------------- sources
const doi = (/** @type {string} */ d) => `https://doi.org/${d}`;
/** @param {string} id @param {string} title @param {string[]} authors @param {number} year @param {string} journal @param {string} d */
const article = (id, title, authors, year, journal, d) => ({
  id,
  kind: 'article',
  title,
  authors,
  year,
  publisher: journal,
  url: doi(d),
  doi: d,
  license: null,
  version: null,
  accessed: ACCESSED,
  ...AGENT,
});
const sources = [
  {
    id: 'cliopatria',
    kind: 'dataset',
    title:
      'Cliopatria: a geospatial database of world-wide political entities from 3400 BCE to 2024 CE',
    authors: ['Bennett, J. S.', 'Seshat Global History Databank'],
    year: 2025,
    publisher: 'Seshat Global History Databank',
    url: 'https://github.com/Seshat-Global-History-Databank/cliopatria',
    doi: '10.1038/s41597-025-04516-9',
    license: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
    version: 'v0.2.2',
    accessed: ACCESSED,
    ...AGENT,
  },
  {
    id: 'wikidata',
    kind: 'database',
    title: 'Wikidata',
    authors: ['Wikidata contributors'],
    year: null,
    publisher: 'Wikimedia Foundation',
    url: 'https://www.wikidata.org/',
    doi: null,
    license: { name: 'CC0 1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/' },
    version: null,
    accessed: ACCESSED,
    ...AGENT,
  },
  {
    id: 'wikimedia-commons',
    kind: 'database',
    title: 'Wikimedia Commons',
    authors: ['Wikimedia Commons contributors'],
    year: null,
    publisher: 'Wikimedia Foundation',
    url: 'https://commons.wikimedia.org/',
    doi: null,
    license: {
      name: 'Per file (see images.json)',
      url: 'https://commons.wikimedia.org/wiki/Commons:Licensing',
    },
    version: null,
    accessed: ACCESSED,
    ...AGENT,
  },
  {
    id: 'ics-chart',
    kind: 'reference',
    title: 'International Chronostratigraphic Chart',
    authors: ['International Commission on Stratigraphy'],
    year: null,
    publisher: 'International Commission on Stratigraphy',
    url: 'https://stratigraphy.org/chart',
    doi: null,
    license: null,
    version: null,
    accessed: ACCESSED,
    ...AGENT,
  },
  {
    id: 'quran',
    kind: 'scripture',
    title: "The Qur'an (references only; text fetched from a trusted API when shown)",
    authors: [],
    year: null,
    publisher: null,
    url: 'https://quran.com/',
    doi: null,
    license: null,
    version: null,
    accessed: ACCESSED,
    ...AGENT,
  },
  {
    id: 'openiti',
    kind: 'database',
    title: 'OpenITI: Open Islamicate Texts Initiative corpus',
    authors: ['OpenITI contributors'],
    year: null,
    publisher: 'OpenITI',
    url: 'https://github.com/OpenITI',
    doi: null,
    license: { name: 'CC BY-NC-SA 4.0', url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
    version: null,
    accessed: ACCESSED,
    ...AGENT,
  },
  article(
    'planck-2018',
    'Planck 2018 results. VI. Cosmological parameters',
    ['Planck Collaboration'],
    2020,
    'Astronomy & Astrophysics',
    '10.1051/0004-6361/201833910',
  ),
  article(
    'connelly-2012',
    'The Absolute Chronology and Thermal Processing of Solids in the Solar Protoplanetary Disk',
    ['Connelly, J. N.', 'Bizzarro, M.'],
    2012,
    'Science',
    '10.1126/science.1226919',
  ),
  article(
    'dalrymple-2001',
    'The age of the Earth in the twentieth century: a problem (mostly) solved',
    ['Dalrymple, G. B.'],
    2001,
    'Geological Society, London, Special Publications',
    '10.1144/GSL.SP.2001.190.01.14',
  ),
  article(
    'nutman-2016',
    'Rapid emergence of life shown by discovery of 3,700-million-year-old microbial structures',
    ['Nutman, A. P.', 'Bennett, V. C.'],
    2016,
    'Nature',
    '10.1038/nature19355',
  ),
  article(
    'bell-2015',
    'Potentially biogenic carbon preserved in a 4.1 billion-year-old zircon',
    ['Bell, E. A.', 'Boehnke, P.'],
    2015,
    'PNAS',
    '10.1073/pnas.1517557112',
  ),
  article(
    'djokic-2017',
    'Earliest signs of life on land preserved in ca. 3.5 Ga hot spring deposits',
    ['Djokic, T.', 'Van Kranendonk, M. J.'],
    2017,
    'Nature Communications',
    '10.1038/ncomms15263',
  ),
  article(
    'gumsley-2017',
    'Timing and tempo of the Great Oxidation Event',
    ['Gumsley, A. P.', 'Chamberlain, K. R.'],
    2017,
    'PNAS',
    '10.1073/pnas.1608824114',
  ),
  article(
    'poulton-2021',
    'A 200-million-year delay in permanent atmospheric oxygenation',
    ['Poulton, S. W.', 'Bekker, A.'],
    2021,
    'Nature',
    '10.1038/s41586-021-03393-7',
  ),
  article(
    'renne-2013',
    'Time Scales of Critical Events Around the Cretaceous-Paleogene Boundary',
    ['Renne, P. R.', 'Deino, A. L.'],
    2013,
    'Science',
    '10.1126/science.1230492',
  ),
  article(
    'harmand-2015',
    '3.3-million-year-old stone tools from Lomekwi 3, West Turkana, Kenya',
    ['Harmand, S.', 'Lewis, J. E.'],
    2015,
    'Nature',
    '10.1038/nature14464',
  ),
  article(
    'richter-2017',
    'The age of the hominin fossils from Jebel Irhoud, Morocco, and the origins of the Middle Stone Age',
    ['Richter, D.', 'Grün, R.'],
    2017,
    'Nature',
    '10.1038/nature22335',
  ),
  article(
    'hublin-2017',
    'New fossils from Jebel Irhoud, Morocco and the pan-African origin of Homo sapiens',
    ['Hublin, J.-J.', 'Ben-Ncer, A.'],
    2017,
    'Nature',
    '10.1038/nature22336',
  ),
];

// ---------------------------------------------------------------- deep time (from the phase-3 file)
const old = JSON.parse(
  readFileSync(join(ROOT, 'scripts', 'data', 'seed', 'deep-time-phase3.json'), 'utf8'),
);
const sourceIdByUrl = Object.fromEntries(sources.filter((s) => s.url).map((s) => [s.url, s.id]));
/** @param {{url: string}[]} list */
const sourceIds = (list) => [
  ...new Set(
    list.map(
      (s) =>
        sourceIdByUrl[s.url] ??
        (() => {
          throw new Error(`unknown source ${s.url}`);
        })(),
    ),
  ),
];

const deepSummaries = /** @type {Record<string, [string, string]>} */ ({
  'big-bang': [
    'The universe begins; the cosmic microwave background dates it to 13.787 ± 0.020 billion years ago.',
    'بداية الكون؛ يحدّد إشعاعُ الخلفية الكونية الميكروي عمرَه بنحو ١٣٫٧٨٧ ± ٠٫٠٢٠ مليار سنة.',
  ],
  'solar-system': [
    'The oldest solids in the Solar System, calcium-aluminium-rich inclusions, formed 4,567.30 ± 0.16 million years ago.',
    'تشكّلت أقدم المواد الصلبة في المجموعة الشمسية قبل ٤٥٦٧٫٣٠ ± ٠٫١٦ مليون سنة.',
  ],
  earth: [
    'Radiometric dating places the formation of the Earth at 4.54 ± 0.05 billion years ago.',
    'يحدّد التأريخ الإشعاعي تشكّل الأرض بنحو ٤٫٥٤ ± ٠٫٠٥ مليار سنة.',
  ],
  'first-life': [
    'The earliest proposed traces of life range from contested 4.1-billion-year-old carbon to 3.48-billion-year-old hot-spring deposits; 3.7-billion-year-old stromatolites are a widely cited marker.',
    'تتراوح أقدم آثار الحياة المقترحة بين كربون عمره ٤٫١ مليار سنة (مختلف فيه) ورواسب ينابيع حارة عمرها ٣٫٤٨ مليار سنة؛ وتُعدّ ستروماتوليتات عمرها ٣٫٧ مليار سنة علامة شائعة.',
  ],
  cambrian: [
    'The Cambrian Period begins 538.8 ± 0.2 million years ago, with a rapid diversification of animal life.',
    'يبدأ العصر الكامبري قبل ٥٣٨٫٨ ± ٠٫٢ مليون سنة مع تنوّع سريع في الحياة الحيوانية.',
  ],
  'k-pg': [
    'A mass extinction at the Cretaceous–Paleogene boundary, 66.0 million years ago, ends the non-avian dinosaurs; an asteroid impact occurred within 33,000 years of it.',
    'انقراض جماعي عند الحد الطباشيري-الباليوجيني قبل ٦٦ مليون سنة أنهى الديناصورات غير الطائرة، ووقع اصطدام كويكب في حدود ٣٣ ألف سنة منه.',
  ],
  'stone-tools': [
    'Stone tools from Lomekwi 3 in Kenya, about 3.3 million years old, are the oldest known.',
    'أدوات حجرية من موقع لومكوي ٣ في كينيا عمرها نحو ٣٫٣ مليون سنة، وهي الأقدم المعروفة.',
  ],
  'homo-sapiens': [
    'Fossils from Jebel Irhoud, Morocco, dated to 315 ± 34 thousand years ago, are the earliest known Homo sapiens.',
    'أحافير جبل إيغود في المغرب، المؤرخة بـ٣١٥ ± ٣٤ ألف سنة، هي أقدم ما يُعرف من الإنسان العاقل.',
  ],
});

const deepEvents = [];
for (const e of old.eras) {
  deepEvents.push({
    id: `era-${e.id}`,
    title: { ...e.label, ar_reviewed: false },
    // The last era ends at the 5000 BCE seam, which is a calendar year, not deep time.
    when: {
      kind: 'span',
      start: { ago: e.from },
      end: e.to <= 7025 ? { year: -5000 } : { ago: e.to },
    },
    category: 'geologic-era',
    tags: ['deep-time'],
    importance: 2,
    religious: false,
    polity_ids: [],
    figure_ids: [],
    place: null,
    color: e.color,
    wikidata_qid: null,
    summary: L(
      `${e.label.en}: from ${fmtAgo(e.from)} to ${fmtAgo(e.to)}.`,
      `${e.label.ar}: من ${fmtAgoAr(e.from)} إلى ${fmtAgoAr(e.to)}.`,
    ),
    body: null,
    ...AGENT,
    certainty: 'high',
    source_ids: sourceIds(e.sources),
  });
}
for (const m of old.markers) {
  if (m.id === 'great-oxidation') continue; // replaced by the span below
  const s = deepSummaries[m.id];
  if (!s) throw new Error(`no summary for ${m.id}`);
  const at = m.range
    ? { ago: m.yearsAgo, earliest: m.range.max, latest: m.range.min }
    : { ago: m.yearsAgo };
  deepEvents.push({
    id: m.id,
    title: { ...m.label, ar_reviewed: false },
    when: { kind: 'point', at },
    category:
      m.id === 'big-bang' || m.id === 'solar-system' || m.id === 'earth'
        ? 'cosmic'
        : m.id === 'stone-tools' || m.id === 'homo-sapiens'
          ? 'human-origins'
          : 'life',
    tags: ['deep-time'],
    importance: 4,
    religious: false,
    polity_ids: [],
    figure_ids: [],
    place: null,
    color: null,
    wikidata_qid: null,
    summary: L(s[0], s[1]),
    body: null,
    ...AGENT,
    certainty: m.certainty,
    source_ids: sourceIds(m.sources),
  });
}
deepEvents.push({
  id: 'great-oxidation',
  title: L('Great Oxidation Event', 'حدث الأكسدة العظيم'),
  when: {
    kind: 'span',
    start: { ago: 2_430_000_000 },
    end: { ago: 2_220_000_000, earliest: 2_320_000_000, latest: 2_220_000_000 },
  },
  category: 'life',
  tags: ['deep-time'],
  importance: 4,
  religious: false,
  polity_ids: [],
  figure_ids: [],
  place: null,
  color: null,
  wikidata_qid: null,
  summary: L(
    'Oxygen first rose in the atmosphere about 2.43 billion years ago, then fluctuated for some 200 million years; permanent oxygenation came about 2.22 billion years ago (earlier estimates: 2.32 billion).',
    'ارتفع الأكسجين في الغلاف الجوي أول مرة قبل نحو ٢٫٤٣ مليار سنة، ثم تذبذب نحو ٢٠٠ مليون سنة، واستقر نهائيًا قبل نحو ٢٫٢٢ مليار سنة (وتقديرات سابقة: ٢٫٣٢ مليار).',
  ),
  body: null,
  ...AGENT,
  certainty: 'medium',
  source_ids: ['poulton-2021', 'gumsley-2017'],
});

function fmtAgo(/** @type {number} */ n) {
  if (n >= 1e9) return `${+(n / 1e9).toFixed(3)} billion years ago`;
  if (n >= 1e6) return `${+(n / 1e6).toFixed(3)} million years ago`;
  return `${n.toLocaleString('en-US')} years ago`;
}
function fmtAgoAr(/** @type {number} */ n) {
  const d = (/** @type {string} */ s) =>
    s
      .replace(/\./g, '٫')
      .replace(/,/g, '٬')
      .replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)] ?? x);
  if (n >= 1e9) return `قبل ${d(String(+(n / 1e9).toFixed(3)))} مليار سنة`;
  if (n >= 1e6) return `قبل ${d(String(+(n / 1e6).toFixed(3)))} مليون سنة`;
  return `قبل ${d(n.toLocaleString('en-US'))} سنة`;
}

// ---------------------------------------------------------------- Wikidata-dated records
/**
 * Events: `date` names the Wikidata property used. `span` uses start/end (P580/P582),
 * `pt` point in time (P585), `inception` P571, `died:<figure qid>` a figure's P570.
 */
const EVENTS = [
  // 117 CE
  {
    id: 'trajans-parthian-campaign',
    qid: 'Q3651751',
    date: 'span',
    cat: 'military',
    imp: 3,
    tags: [],
    rel: false,
    polities: ['roman-empire', 'parthian-empire'],
    figures: ['trajan'],
    s: [
      'Trajan campaigns against Parthia and briefly takes Mesopotamia, the high-water mark of Roman expansion.',
      'يشنّ تراجان حملة على الفرثيين ويستولي على بلاد الرافدين مؤقتًا، وهي ذروة التوسع الروماني.',
    ],
  },
  {
    id: 'death-of-trajan',
    qid: 'Q1425',
    date: 'died',
    title: ['Death of Trajan; Hadrian becomes emperor', 'وفاة تراجان وتولّي هادريان الحكم'],
    cat: 'political',
    imp: 4,
    tags: [],
    rel: false,
    polities: ['roman-empire'],
    figures: ['trajan', 'hadrian'],
    s: [
      'Trajan dies in 117 and is succeeded by Hadrian, who gives up the new eastern provinces.',
      'يتوفى تراجان سنة ١١٧ ويخلفه هادريان الذي يتخلى عن الولايات الشرقية الجديدة.',
    ],
  },
  // 610–661 CE
  {
    id: 'first-revelation',
    qid: 'Q4115424',
    date: 'pt',
    title: ['First revelation', 'نزول الوحي'],
    cat: 'religious',
    imp: 5,
    tags: ['islam', 'prophets'],
    rel: true,
    polities: [],
    figures: ['muhammad'],
    s: [
      'In Islamic tradition, the Prophet Muhammad ﷺ receives the first revelation in the cave of Hira near Mecca.',
      'وفق التراث الإسلامي، نزل الوحي أول مرة على النبي محمد ﷺ في غار حراء قرب مكة.',
    ],
  },
  {
    id: 'hijra',
    qid: 'Q131482',
    date: 'pt',
    title: ['The Hijra: migration to Medina', 'الهجرة النبوية إلى المدينة'],
    cat: 'migration',
    imp: 5,
    tags: ['islam', 'prophets'],
    rel: true,
    polities: [],
    figures: ['muhammad', 'abu-bakr'],
    s: [
      'The Prophet Muhammad ﷺ and his followers migrate from Mecca to Medina; the Hijri calendar counts its years from this event.',
      'هاجر النبي محمد ﷺ وأصحابه من مكة إلى المدينة، ومن هذا الحدث يبدأ التقويم الهجري.',
    ],
  },
  {
    id: 'battle-of-badr',
    qid: 'Q486124',
    date: 'pt',
    title: ['Battle of Badr', 'غزوة بدر'],
    cat: 'military',
    imp: 4,
    tags: ['islam'],
    rel: true,
    polities: [],
    figures: ['muhammad'],
    s: [
      'The Muslims of Medina defeat a larger Meccan force at Badr.',
      'انتصر مسلمو المدينة على جيش قريش الأكبر عددًا في بدر.',
    ],
  },
  {
    id: 'battle-of-uhud',
    qid: 'Q488278',
    date: 'pt',
    title: ['Battle of Uhud', 'غزوة أحد'],
    cat: 'military',
    imp: 3,
    tags: ['islam'],
    rel: true,
    polities: [],
    figures: ['muhammad'],
    s: [
      'Meccan forces fight the Muslims at Mount Uhud near Medina; the Muslims suffer heavy losses.',
      'قاتلت قريش المسلمين عند جبل أحد قرب المدينة، وتكبّد المسلمون خسائر كبيرة.',
    ],
  },
  {
    id: 'battle-of-the-trench',
    qid: 'Q826083',
    date: 'pt',
    title: ['Battle of the Trench', 'غزوة الخندق'],
    cat: 'military',
    imp: 3,
    tags: ['islam'],
    rel: true,
    polities: [],
    figures: ['muhammad'],
    s: [
      'A confederate army besieges Medina, which is defended by a trench; the siege fails.',
      'حاصرت الأحزاب المدينة المحصّنة بخندق، وفشل الحصار.',
    ],
  },
  {
    id: 'treaty-of-hudaybiyyah',
    qid: 'Q1647162',
    date: 'pt',
    title: ['Treaty of Hudaybiyyah', 'صلح الحديبية'],
    cat: 'treaty',
    imp: 4,
    tags: ['islam'],
    rel: true,
    polities: [],
    figures: ['muhammad'],
    s: [
      'A truce between the Muslims of Medina and the Quraysh of Mecca.',
      'هدنة بين مسلمي المدينة وقريش في مكة.',
    ],
  },
  {
    id: 'battle-of-mutah',
    qid: 'Q1639459',
    date: 'pt',
    title: ["Battle of Mu'tah", 'غزوة مؤتة'],
    cat: 'military',
    imp: 2,
    tags: ['islam'],
    rel: true,
    polities: ['eastern-roman-empire', 'ghassanids'],
    figures: ['khalid-ibn-al-walid'],
    s: [
      'The first major clash between Muslim forces and Byzantine-allied troops, east of the Jordan.',
      'أول مواجهة كبرى بين المسلمين وقوات حليفة للبيزنطيين شرق نهر الأردن.',
    ],
  },
  // Wikidata lists both 629 and 630 at year precision; the conquest is usually dated to 630 (8 AH), kept with 629 as the earliest bound.
  {
    id: 'conquest-of-mecca',
    qid: 'Q2092033',
    date: 'pt',
    at: { year: 630, earliest: 629 },
    title: ['Conquest of Mecca', 'فتح مكة'],
    cat: 'military',
    imp: 5,
    tags: ['islam'],
    rel: true,
    polities: [],
    figures: ['muhammad'],
    s: ['The Muslims enter Mecca largely without fighting.', 'دخل المسلمون مكة دون قتال يُذكر.'],
  },
  {
    id: 'death-of-muhammad',
    qid: 'Q9458',
    date: 'died',
    title: ['Death of the Prophet Muhammad ﷺ', 'وفاة النبي محمد ﷺ'],
    cat: 'religious',
    imp: 5,
    tags: ['islam', 'prophets'],
    rel: true,
    polities: [],
    figures: ['muhammad', 'abu-bakr'],
    s: [
      'The Prophet Muhammad ﷺ dies in Medina; Abu Bakr becomes the first caliph.',
      'توفي النبي محمد ﷺ في المدينة، وأصبح أبو بكر أول الخلفاء.',
    ],
  },
  {
    id: 'ridda-wars',
    qid: 'Q1348630',
    date: 'span',
    title: ['Ridda Wars', 'حروب الردة'],
    cat: 'military',
    imp: 3,
    tags: ['islam'],
    rel: false,
    polities: ['rashidun-caliphate'],
    figures: ['abu-bakr', 'khalid-ibn-al-walid'],
    s: [
      'Abu Bakr’s campaigns bring the tribes of Arabia back under Medina’s authority.',
      'حملات أبي بكر التي أعادت قبائل الجزيرة العربية إلى سلطة المدينة.',
    ],
  },
  {
    id: 'muslim-conquest-of-persia',
    qid: 'Q887684',
    date: 'span',
    title: ['Muslim conquest of Persia', 'الفتح الإسلامي لفارس'],
    cat: 'military',
    imp: 5,
    tags: ['islam'],
    rel: false,
    polities: ['rashidun-caliphate', 'sasanian-empire'],
    figures: ['umar', 'yazdegerd-iii'],
    s: [
      'Arab Muslim armies conquer the Sasanian Empire, ending four centuries of Sasanian rule.',
      'فتحت الجيوش العربية المسلمة الإمبراطورية الساسانية منهيةً أربعة قرون من حكمها.',
    ],
  },
  {
    id: 'battle-of-the-yarmuk',
    qid: 'Q194226',
    date: 'span',
    title: ['Battle of the Yarmuk', 'معركة اليرموك'],
    cat: 'military',
    imp: 5,
    tags: ['islam'],
    rel: false,
    polities: ['rashidun-caliphate', 'eastern-roman-empire'],
    figures: ['khalid-ibn-al-walid', 'heraclius'],
    s: [
      'A decisive Muslim victory over the Byzantine army that opens Syria to the caliphate.',
      'انتصار حاسم للمسلمين على الجيش البيزنطي فتح بلاد الشام أمام الخلافة.',
    ],
  },
  {
    id: 'battle-of-al-qadisiyyah',
    qid: 'Q836844',
    date: 'span',
    title: ['Battle of al-Qadisiyyah', 'معركة القادسية'],
    cat: 'military',
    imp: 4,
    tags: ['islam'],
    rel: false,
    polities: ['rashidun-caliphate', 'sasanian-empire'],
    figures: ['umar'],
    s: [
      'Muslim forces defeat the Sasanian army in Iraq.',
      'هزمت القوات الإسلامية الجيش الساساني في العراق.',
    ],
  },
  {
    id: 'siege-of-jerusalem-637',
    qid: 'Q815154',
    date: 'span',
    title: ['Siege of Jerusalem', 'فتح بيت المقدس'],
    cat: 'military',
    imp: 4,
    tags: ['islam'],
    rel: false,
    polities: ['rashidun-caliphate', 'eastern-roman-empire'],
    figures: ['umar'],
    s: [
      'Jerusalem surrenders to the caliphate after a siege; Umar comes to receive the city.',
      'استسلمت القدس للخلافة بعد حصار، وقدم عمر لتسلّم المدينة.',
    ],
  },
  {
    id: 'arab-conquest-of-egypt',
    qid: 'Q317519',
    date: 'span',
    title: ['Arab conquest of Egypt', 'الفتح الإسلامي لمصر'],
    cat: 'military',
    imp: 4,
    tags: ['islam'],
    rel: false,
    polities: ['rashidun-caliphate', 'eastern-roman-empire'],
    figures: ['umar'],
    s: [
      'Muslim armies take Byzantine Egypt, including Alexandria.',
      'فتحت الجيوش الإسلامية مصر البيزنطية بما فيها الإسكندرية.',
    ],
  },
  {
    id: 'battle-of-nahavand',
    qid: 'Q603549',
    date: 'pt',
    title: ['Battle of Nahavand', 'معركة نهاوند'],
    cat: 'military',
    imp: 3,
    tags: ['islam'],
    rel: false,
    polities: ['rashidun-caliphate', 'sasanian-empire'],
    figures: ['umar', 'yazdegerd-iii'],
    s: [
      'The last great Sasanian field army is defeated in western Iran.',
      'هُزم آخر جيش ساساني كبير في غرب إيران.',
    ],
  },
  {
    id: 'assassination-of-uthman',
    qid: 'Q3625539',
    date: 'pt',
    title: ['Assassination of Uthman', 'مقتل عثمان بن عفان'],
    cat: 'political',
    imp: 4,
    tags: ['islam'],
    rel: false,
    polities: ['rashidun-caliphate'],
    figures: ['uthman'],
    s: [
      'The third caliph is killed in Medina, opening the First Fitna.',
      'قُتل الخليفة الثالث في المدينة، فبدأت الفتنة الأولى.',
    ],
  },
  {
    id: 'first-fitna',
    qid: 'Q1417059',
    date: 'span',
    title: ['First Fitna', 'الفتنة الأولى'],
    cat: 'military',
    imp: 4,
    tags: ['islam'],
    rel: false,
    polities: ['rashidun-caliphate', 'umayyad-caliphate'],
    figures: ['ali', 'aisha'],
    s: [
      'A civil war over the caliphate after the death of Uthman.',
      'حرب أهلية على الخلافة بعد مقتل عثمان.',
    ],
  },
  {
    id: 'battle-of-the-camel',
    qid: 'Q1133574',
    date: 'pt',
    title: ['Battle of the Camel', 'موقعة الجمل'],
    cat: 'military',
    imp: 3,
    tags: ['islam'],
    rel: false,
    polities: ['rashidun-caliphate'],
    figures: ['ali', 'aisha'],
    s: [
      'Ali’s forces fight those of Aisha, Talha and al-Zubayr near Basra.',
      'قاتلت قوات علي قوات عائشة وطلحة والزبير قرب البصرة.',
    ],
  },
  {
    id: 'battle-of-siffin',
    qid: 'Q735876',
    date: 'span',
    title: ['Battle of Siffin', 'معركة صفين'],
    cat: 'military',
    imp: 3,
    tags: ['islam'],
    rel: false,
    polities: ['rashidun-caliphate'],
    figures: ['ali'],
    s: [
      'Ali’s army meets that of Mu’awiya on the Euphrates; the battle ends in arbitration.',
      'التقى جيش علي بجيش معاوية على الفرات، وانتهت المعركة بالتحكيم.',
    ],
  },
  {
    id: 'assassination-of-ali',
    qid: 'Q20650851',
    date: 'pt',
    title: ['Assassination of Ali', 'اغتيال علي بن أبي طالب'],
    cat: 'political',
    imp: 4,
    tags: ['islam'],
    rel: false,
    polities: ['rashidun-caliphate'],
    figures: ['ali'],
    s: [
      'The fourth caliph is assassinated in Kufa, ending the Rashidun era.',
      'اغتيل الخليفة الرابع في الكوفة، فانتهى عهد الخلفاء الراشدين.',
    ],
  },
  {
    id: 'umayyad-caliphate-founded',
    qid: 'Q8575586',
    date: 'inception',
    title: ['Umayyad Caliphate founded', 'قيام الدولة الأموية'],
    cat: 'political',
    imp: 4,
    tags: ['islam'],
    rel: false,
    polities: ['umayyad-caliphate'],
    figures: [],
    s: [
      'Mu’awiya becomes caliph and the caliphate passes to the Umayyad family, ruling from Damascus.',
      'أصبح معاوية خليفة وانتقلت الخلافة إلى بني أمية وعاصمتهم دمشق.',
    ],
  },
  {
    id: 'byzantine-sasanian-war-602-628',
    qid: 'Q2326099',
    date: 'span',
    title: ['Byzantine–Sasanian War of 602–628', 'الحرب البيزنطية الساسانية (٦٠٢–٦٢٨)'],
    cat: 'military',
    imp: 4,
    tags: [],
    rel: false,
    polities: ['eastern-roman-empire', 'sasanian-empire'],
    figures: ['heraclius', 'khosrow-ii'],
    s: [
      'The last and longest war between the two empires leaves both exhausted on the eve of the Arab conquests.',
      'آخر الحروب بين الإمبراطوريتين وأطولها، تركتهما منهكتين عشية الفتوحات العربية.',
    ],
  },
  {
    id: 'battle-of-nineveh-627',
    qid: 'Q755966',
    date: 'pt',
    title: ['Battle of Nineveh', 'معركة نينوى'],
    cat: 'military',
    imp: 3,
    tags: [],
    rel: false,
    polities: ['eastern-roman-empire', 'sasanian-empire'],
    figures: ['heraclius'],
    s: [
      'Heraclius defeats a Sasanian army near Nineveh, turning the war in Byzantium’s favour.',
      'هزم هرقل جيشًا ساسانيًا قرب نينوى، فمالت الحرب لصالح بيزنطة.',
    ],
  },
  {
    id: 'tang-dynasty-founded',
    qid: 'Q9683',
    date: 'inception',
    title: ['Tang dynasty founded', 'قيام سلالة تانغ'],
    cat: 'political',
    imp: 4,
    tags: [],
    rel: false,
    polities: ['tang-dynasty', 'sui-dynasty'],
    figures: ['taizong'],
    s: [
      'The Tang dynasty replaces the Sui and reunifies China.',
      'حلّت سلالة تانغ محل سلالة سوي وأعادت توحيد الصين.',
    ],
  },
];

const FIGURES = [
  {
    id: 'muhammad',
    qid: 'Q9458',
    kind: 'prophet',
    gender: 'male',
    hon: 'pbuh',
    roles: ['prophet'],
    tags: ['islam', 'prophets'],
    rel: true,
    polities: [],
    name: ['Muhammad', 'محمد'],
    s: [
      'The Prophet of Islam ﷺ; born in Mecca, he died in Medina in 632.',
      'نبي الإسلام ﷺ؛ وُلد في مكة وتوفي في المدينة سنة ٦٣٢.',
    ],
    born: 'override',
    bornValue: { year: 570, latest: 571 },
    certainty: 'traditional',
  },
  {
    id: 'khadijah',
    qid: 'Q42034',
    kind: 'companion',
    gender: 'female',
    hon: 'ra_f',
    roles: ['merchant'],
    tags: ['islam'],
    rel: true,
    polities: [],
    name: ['Khadija bint Khuwaylid', 'خديجة بنت خويلد'],
    s: [
      'The first wife of the Prophet Muhammad ﷺ and the first to accept Islam.',
      'أولى زوجات النبي محمد ﷺ وأول من آمن به.',
    ],
    born: 'none',
  },
  {
    id: 'abu-bakr',
    qid: 'Q334923',
    kind: 'companion',
    gender: 'male',
    hon: 'ra',
    roles: ['caliph'],
    tags: ['islam'],
    rel: true,
    polities: ['rashidun-caliphate'],
    name: ['Abu Bakr', 'أبو بكر الصديق'],
    s: [
      'Companion of the Prophet ﷺ and the first caliph (632–634).',
      'صاحب النبي ﷺ وأول الخلفاء (٦٣٢–٦٣٤).',
    ],
  },
  {
    id: 'umar',
    qid: 'Q8467',
    kind: 'companion',
    gender: 'male',
    hon: 'ra',
    roles: ['caliph'],
    tags: ['islam'],
    rel: true,
    polities: ['rashidun-caliphate'],
    name: ['Umar ibn al-Khattab', 'عمر بن الخطاب'],
    s: [
      'The second caliph (634–644), under whom Syria, Iraq, Egypt and much of Iran were conquered.',
      'الخليفة الثاني (٦٣٤–٦٤٤)، وفي عهده فُتحت الشام والعراق ومصر وأكثر إيران.',
    ],
  },
  {
    id: 'uthman',
    qid: 'Q37731',
    kind: 'companion',
    gender: 'male',
    hon: 'ra',
    roles: ['caliph'],
    tags: ['islam'],
    rel: true,
    polities: ['rashidun-caliphate'],
    name: ['Uthman ibn Affan', 'عثمان بن عفان'],
    s: [
      'The third caliph (644–656), remembered for the standard written copy of the Qur’an.',
      'الخليفة الثالث (٦٤٤–٦٥٦)، ويُذكر بجمع المصحف في نسخة معتمدة.',
    ],
    born: 'override',
    bornValue: { year: 574, latest: 575 },
    certainty: 'medium',
  },
  {
    id: 'ali',
    qid: 'Q39619',
    kind: 'companion',
    gender: 'male',
    hon: 'ra',
    roles: ['caliph'],
    tags: ['islam'],
    rel: true,
    polities: ['rashidun-caliphate'],
    name: ['Ali ibn Abi Talib', 'علي بن أبي طالب'],
    s: [
      'Cousin and son-in-law of the Prophet ﷺ and the fourth caliph (656–661).',
      'ابن عم النبي ﷺ وصهره، ورابع الخلفاء (٦٥٦–٦٦١).',
    ],
    born: 'override',
    bornValue: { year: 599 },
    certainty: 'medium',
  },
  {
    id: 'aisha',
    qid: 'Q4730963',
    kind: 'companion',
    gender: 'female',
    hon: 'ra_f',
    roles: ['scholar'],
    tags: ['islam'],
    rel: true,
    polities: [],
    name: ['Aisha bint Abi Bakr', 'عائشة بنت أبي بكر'],
    s: [
      'Wife of the Prophet ﷺ and a major transmitter of hadith.',
      'زوجة النبي ﷺ ومن أكثر رواة الحديث.',
    ],
    born: 'none',
    died: 'override',
    diedValue: { year: 678, earliest: 677 },
  },
  {
    id: 'khalid-ibn-al-walid',
    qid: 'Q26918',
    kind: 'companion',
    gender: 'male',
    hon: 'ra',
    roles: ['general'],
    tags: ['islam'],
    rel: true,
    polities: ['rashidun-caliphate'],
    name: ['Khalid ibn al-Walid', 'خالد بن الوليد'],
    s: [
      'Commander in the Ridda Wars and the conquest of Syria, including the Yarmuk.',
      'قائد في حروب الردة وفتح الشام، ومنها اليرموك.',
    ],
  },
  {
    id: 'heraclius',
    qid: 'Q41852',
    kind: 'ruler',
    gender: 'male',
    hon: null,
    roles: ['emperor'],
    tags: [],
    rel: false,
    polities: ['eastern-roman-empire'],
    name: ['Heraclius', 'هرقل'],
    s: [
      'Byzantine emperor (610–641) who defeated the Sasanians and then lost Syria and Egypt to the caliphate.',
      'إمبراطور بيزنطي (٦١٠–٦٤١) هزم الساسانيين ثم خسر الشام ومصر للخلافة.',
    ],
    image: 'Heraclius and Heraclius Constantine solidus.jpg',
    alt: [
      'Gold solidus of Heraclius with his son Heraclius Constantine',
      'دينار ذهبي لهرقل مع ابنه هرقل قسطنطين',
    ],
  },
  {
    id: 'khosrow-ii',
    qid: 'Q212732',
    kind: 'ruler',
    gender: 'male',
    hon: null,
    roles: ['shahanshah'],
    tags: [],
    rel: false,
    polities: ['sasanian-empire'],
    name: ['Khosrow II', 'كسرى الثاني'],
    s: [
      'Sasanian king of kings whose war with Byzantium reached Egypt and Constantinople.',
      'ملك ملوك الساسانيين، بلغت حربه مع بيزنطة مصر والقسطنطينية.',
    ],
    image: 'KhosrauIIGoldCoinCroppedHistoryofIran.jpg',
    alt: ['Gold coin of Khosrow II', 'عملة ذهبية لكسرى الثاني'],
  },
  {
    id: 'yazdegerd-iii',
    qid: 'Q208463',
    kind: 'ruler',
    gender: 'male',
    hon: null,
    roles: ['shahanshah'],
    tags: [],
    rel: false,
    polities: ['sasanian-empire'],
    name: ['Yazdegerd III', 'يزدجرد الثالث'],
    s: [
      'The last Sasanian king, who died in flight after the Muslim conquest of Iran.',
      'آخر ملوك الساسانيين، مات هاربًا بعد الفتح الإسلامي لإيران.',
    ],
    image: 'Coin of the Sasanian king Yazdegerd III, 651 mint (Cropped).jpg',
    alt: ['Silver coin of Yazdegerd III', 'عملة فضية ليزدجرد الثالث'],
  },
  {
    id: 'taizong',
    qid: 'Q9701',
    kind: 'ruler',
    gender: 'male',
    hon: null,
    roles: ['emperor'],
    tags: [],
    rel: false,
    polities: ['tang-dynasty'],
    name: ['Emperor Taizong of Tang', 'الإمبراطور تايزونغ'],
    s: [
      'Second Tang emperor (626–649), who consolidated the dynasty and expanded it into Central Asia.',
      'ثاني أباطرة تانغ (٦٢٦–٦٤٩)، رسّخ حكم السلالة ووسّعه في آسيا الوسطى.',
    ],
    image: 'TangTaizong.jpg',
    alt: ['Portrait of Emperor Taizong of Tang', 'صورة الإمبراطور تايزونغ'],
  },
  {
    id: 'harsha',
    qid: 'Q216895',
    kind: 'ruler',
    gender: 'male',
    hon: null,
    roles: ['king'],
    tags: [],
    rel: false,
    polities: ['harshas-empire'],
    name: ['Harsha', 'هارشا'],
    s: [
      'King who ruled much of northern India from Kannauj in the early seventh century.',
      'ملك حكم معظم شمال الهند من قنّوج في مطلع القرن السابع.',
    ],
    image: 'Harshavardhana Circa AD 606-647.jpg',
    alt: ['Coin of Harsha', 'عملة للملك هارشا'],
  },
  {
    id: 'trajan',
    qid: 'Q1425',
    kind: 'ruler',
    gender: 'male',
    hon: null,
    roles: ['emperor'],
    tags: [],
    rel: false,
    polities: ['roman-empire'],
    name: ['Trajan', 'تراجان'],
    s: [
      'Roman emperor (98–117) under whom the empire reached its greatest extent.',
      'إمبراطور روماني (٩٨–١١٧) بلغت الإمبراطورية في عهده أقصى اتساعها.',
    ],
    image: 'Traianus Glyptothek Munich 336.jpg',
    alt: ['Marble bust of Trajan', 'تمثال نصفي رخامي لتراجان'],
  },
  {
    id: 'hadrian',
    qid: 'Q1427',
    kind: 'ruler',
    gender: 'male',
    hon: null,
    roles: ['emperor'],
    tags: [],
    rel: false,
    polities: ['roman-empire'],
    name: ['Hadrian', 'هادريان'],
    s: [
      'Roman emperor (117–138) who consolidated the frontiers, including Hadrian’s Wall in Britain.',
      'إمبراطور روماني (١١٧–١٣٨) ثبّت حدود الإمبراطورية، ومنها سور هادريان في بريطانيا.',
    ],
    image: 'Bust Hadrian Musei Capitolini MC817.jpg',
    alt: ['Marble bust of Hadrian', 'تمثال نصفي رخامي لهادريان'],
  },
  {
    id: 'emperor-an-of-han',
    qid: 'Q7285',
    kind: 'ruler',
    gender: 'male',
    hon: null,
    roles: ['emperor'],
    tags: [],
    rel: false,
    polities: ['han-dynasty'],
    name: ['Emperor An of Han', 'الإمبراطور آن من هان'],
    s: ['Eastern Han emperor reigning in 117.', 'إمبراطور من سلالة هان الشرقية كان يحكم سنة ١١٧.'],
  },
  // Prophets of the sacred lane: undated by design (born/died null), religious, draft until reviewed.
  ...[
    [
      'adam',
      'Q2001710',
      'Adam',
      'آدم',
      'The first human and the first prophet in Islamic belief.',
      'أول البشر وأول الأنبياء في العقيدة الإسلامية.',
    ],
    [
      'nuh',
      'Q1782672',
      'Noah (Nuh)',
      'نوح',
      'Prophet sent to his people, saved with the believers in the ark.',
      'نبي أُرسل إلى قومه ونجا مع المؤمنين في السفينة.',
    ],
    [
      'ibrahim',
      'Q1768161',
      'Abraham (Ibrahim)',
      'إبراهيم',
      'Prophet revered as the forefather of the Abrahamic faiths.',
      'نبي يُجلّ بوصفه أبا الأديان الإبراهيمية.',
    ],
    [
      'musa',
      'Q1990155',
      'Moses (Musa)',
      'موسى',
      'Prophet sent to Pharaoh and the Children of Israel.',
      'نبي أُرسل إلى فرعون وبني إسرائيل.',
    ],
    [
      'isa',
      'Q51664',
      'Jesus (Isa)',
      'عيسى',
      'Prophet, son of Maryam, in Islamic belief.',
      'نبي، ابن مريم، في العقيدة الإسلامية.',
    ],
  ].map(([id, qid, en, ar, sEn, sAr]) => ({
    id,
    qid,
    kind: 'prophet',
    gender: 'male',
    hon: 'as',
    roles: ['prophet'],
    tags: ['prophets'],
    rel: true,
    polities: [],
    name: [en, ar],
    s: [sEn, sAr],
    born: 'none',
    died: 'none',
    certainty: 'traditional',
    extraSources: ['quran'],
  })),
];

const DOCUMENTS = [
  {
    id: 'constitution-of-medina',
    qid: 'Q158687',
    date: 'pt',
    kind: 'charter',
    lang: 'ar',
    rel: true,
    tags: ['islam'],
    openiti: null,
    title: ['Constitution of Medina', 'صحيفة المدينة'],
    s: [
      'An agreement among the communities of Medina, preserved in the early biographies of the Prophet ﷺ.',
      'اتفاق بين جماعات المدينة، محفوظ في كتب السيرة النبوية المبكرة.',
    ],
  },
  {
    id: 'treaty-of-hudaybiyyah-text',
    qid: 'Q1647162',
    date: 'pt',
    kind: 'treaty',
    lang: 'ar',
    rel: true,
    tags: ['islam'],
    openiti: null,
    title: ['Treaty of Hudaybiyyah (text)', 'نص صلح الحديبية'],
    s: [
      'The terms of the truce of Hudaybiyyah as transmitted in the sira and hadith literature.',
      'بنود صلح الحديبية كما وردت في كتب السيرة والحديث.',
    ],
  },
  {
    id: 'tabari-history',
    qid: 'Q129048',
    date: null,
    kind: 'chronicle',
    lang: 'ar',
    rel: false,
    tags: ['islam'],
    openiti: '0310Tabari.Tarikh',
    title: ['History of the Prophets and Kings (al-Tabari)', 'تاريخ الرسل والملوك (الطبري)'],
    s: [
      'Al-Tabari’s universal chronicle, a principal source for the early caliphate and the conquests.',
      'تاريخ الطبري العام، من أهم مصادر الخلافة المبكرة والفتوح.',
    ],
  },
  {
    id: 'ibn-hisham-sira',
    qid: 'Q1436115',
    date: null,
    kind: 'biography',
    lang: 'ar',
    rel: true,
    tags: ['islam'],
    openiti: '0213IbnHisham.SiraNabawiyya',
    title: ['The Sira of Ibn Hisham', 'السيرة النبوية لابن هشام'],
    s: [
      'Ibn Hisham’s recension of Ibn Ishaq’s biography of the Prophet ﷺ.',
      'رواية ابن هشام لسيرة ابن إسحاق النبوية.',
    ],
  },
  {
    id: 'baladhuri-futuh',
    qid: 'Q5510585',
    date: null,
    kind: 'chronicle',
    lang: 'ar',
    rel: false,
    tags: ['islam'],
    openiti: '0279Baladhuri.FutuhBuldan',
    title: ['Futuh al-Buldan (al-Baladhuri)', 'فتوح البلدان (البلاذري)'],
    s: [
      'Al-Baladhuri’s account of the early Muslim conquests, region by region.',
      'رواية البلاذري للفتوح الإسلامية المبكرة إقليمًا إقليمًا.',
    ],
  },
];

const SACRED = [
  [
    'adam',
    ['Adam', 'آدم'],
    ['2:30-38'],
    ['Creation of Adam and his descent to earth.', 'خلق آدم وهبوطه إلى الأرض.'],
  ],
  [
    'nuh',
    ['Nuh', 'نوح'],
    ['71:1-28', '11:25-49'],
    ['Nuh calls his people; the flood and the ark.', 'دعوة نوح قومه، والطوفان والسفينة.'],
  ],
  [
    'ibrahim',
    ['Ibrahim', 'إبراهيم'],
    ['6:74-83', '14:35-41'],
    [
      'Ibrahim turns from idols to the One God; his prayer for Mecca.',
      'إعراض إبراهيم عن الأصنام إلى الإله الواحد، ودعاؤه لمكة.',
    ],
  ],
  [
    'musa',
    ['Musa', 'موسى'],
    ['20:9-98', '28:3-46'],
    [
      'Musa is called at the fire, sent to Pharaoh, and leads the Children of Israel out of Egypt.',
      'نداء موسى عند النار، وإرساله إلى فرعون، وخروجه ببني إسرائيل من مصر.',
    ],
  ],
  [
    'isa',
    ['Isa', 'عيسى'],
    ['19:16-36', '3:45-59'],
    ['The annunciation to Maryam and the birth of Isa.', 'البشارة لمريم وميلاد عيسى.'],
  ],
  [
    'muhammad',
    ['Muhammad ﷺ', 'محمد ﷺ'],
    ['33:40', '48:29'],
    ['Muhammad ﷺ, the seal of the prophets.', 'محمد ﷺ خاتم النبيين.'],
  ],
];

// ---------------------------------------------------------------- build
function wdTime(/** @type {any} */ f, /** @type {string} */ prop) {
  const vals = (f[prop] ?? []).filter(
    (/** @type {any} */ v) => v.precision >= 9 && v.year !== null,
  );
  if (!vals.length) return null;
  // Central value: the preferred-rank statement, else the most precise, else the first listed.
  const preferred = vals.find((/** @type {any} */ v) => v.rank === 'preferred');
  const mostPrecise = [...vals].sort((a, b) => b.precision - a.precision)[0];
  const years = [...new Set(vals.map((/** @type {any} */ v) => v.year))].sort((a, b) => a - b);
  const year = (preferred ?? mostPrecise).year;
  if (years.length === 1 || preferred) return { year };
  return { year, earliest: years[0], latest: years.at(-1) };
}

/** Kind of each companion record (2026-12-18: "companion" became the is_companion flag). */
const COMPANION_KIND = /** @type {Record<string, string>} */ ({
  'abu-bakr': 'ruler',
  umar: 'ruler',
  uthman: 'ruler',
  ali: 'ruler',
  'khalid-ibn-al-walid': 'military',
  khadijah: 'other',
  aisha: 'scholar',
});

async function main() {
  const force = process.argv.includes('--force');
  for (const t of ['sources', 'events', 'figures', 'documents', 'images', 'sacred_sequence']) {
    if (!force && existsSync(join(ROOT, 'data', `${t}.json`)))
      throw new Error(`data/${t}.json exists; use --force to overwrite`);
  }
  const qids = [...new Set([...EVENTS, ...FIGURES, ...DOCUMENTS].map((x) => x.qid))];
  const wd = new Map((await facts(qids)).map((x) => [x.qid, x]));
  const W = (/** @type {string} */ q) =>
    wd.get(q) ??
    (() => {
      throw new Error(`no facts for ${q}`);
    })();
  const gaps = [];

  const events = [...deepEvents];
  for (const e of EVENTS) {
    const f = W(e.qid);
    /** @type {any} */
    let when = null;
    if (e.date === 'span') {
      const start = wdTime(f, 'start');
      const end = wdTime(f, 'end');
      if (start && end) when = { kind: 'span', start, end };
    } else {
      const prop = { pt: 'pointInTime', inception: 'inception', died: 'died' }[e.date] ?? '';
      const at = e.at ?? wdTime(f, prop);
      if (at) when = { kind: 'point', at };
    }
    if (!when) {
      gaps.push(`event ${e.id}: no ${e.date} date on Wikidata ${e.qid}`);
      continue;
    }
    events.push({
      id: e.id,
      title: L(e.title?.[0] ?? f.en, e.title?.[1] ?? f.ar),
      when,
      category: e.cat,
      tags: e.tags,
      importance: e.imp,
      religious: e.rel,
      polity_ids: e.polities,
      figure_ids: e.figures,
      place: null,
      color: null,
      wikidata_qid: e.date === 'died' || e.date === 'inception' ? null : e.qid,
      summary: L(e.s[0], e.s[1]),
      body: null,
      ...AGENT,
      certainty: e.rel ? 'traditional' : 'medium',
      source_ids: ['wikidata'],
    });
  }

  const comm = new Map(
    (await commons(FIGURES.filter((f) => f.image).map((f) => /** @type {string} */ (f.image)))).map(
      (c) => [c.file, c],
    ),
  );
  const images = [];
  const figures = FIGURES.map((x) => {
    const f = W(x.qid);
    const born = x.born === 'none' ? null : x.born === 'override' ? x.bornValue : wdTime(f, 'born');
    const died = x.died === 'none' ? null : x.died === 'override' ? x.diedValue : wdTime(f, 'died');
    let image_id = null;
    if (x.image) {
      const c = comm.get(x.image);
      if (c?.thumb && c.page && c.license) {
        image_id = `img-${x.id}`;
        const https = (/** @type {string|null} */ u) => (u ? u.replace(/^http:/, 'https:') : null);
        const dedupe = (/** @type {string} */ s) => {
          const h = s.length / 2;
          return s.length % 2 === 0 && s.slice(0, h) === s.slice(h) ? s.slice(0, h) : s;
        };
        images.push({
          id: image_id,
          file: x.image,
          page_url: https(c.page),
          thumb_url: https(c.thumb),
          alt: L(x.alt?.[0] ?? x.name[0], x.alt?.[1] ?? x.name[1]),
          credit: dedupe(c.artist || c.credit || 'Wikimedia Commons'),
          license: { name: c.license, url: https(c.licenseUrl) },
          subject: { kind: 'figure', id: x.id },
          ...AGENT,
          certainty: 'high',
          source_ids: ['wikimedia-commons'],
        });
      } else gaps.push(`image for ${x.id}: Commons metadata incomplete`);
    }
    return {
      id: x.id,
      name: L(x.name[0], x.name[1]),
      // Companions keep their role as kind; honorifics are derived (lib/figures/honorific.ts).
      kind: x.kind === 'companion' ? COMPANION_KIND[x.id] : x.kind,
      is_companion: x.kind === 'companion',
      roles: x.roles,
      gender: x.gender,
      born,
      died,
      polity_ids: x.polities,
      tags: x.tags,
      image_id,
      religious: x.rel,
      wikidata_qid: x.qid,
      openiti_id: null,
      summary: L(x.s[0], x.s[1]),
      body: null,
      ...AGENT,
      certainty: x.certainty ?? 'medium',
      source_ids: ['wikidata', ...(x.extraSources ?? [])],
    };
  });

  const documents = DOCUMENTS.map((d) => {
    const f = W(d.qid);
    const at = d.date ? wdTime(f, 'pointInTime') : null;
    return {
      id: d.id,
      title: L(d.title[0], d.title[1]),
      kind: d.kind,
      when: at ? { kind: 'point', at } : null,
      author_figure_id: null,
      language: d.lang,
      quran_refs: [],
      religious: d.rel,
      tags: d.tags,
      wikidata_qid: d.qid,
      openiti_id: d.openiti,
      summary: L(d.s[0], d.s[1]),
      body: null,
      ...AGENT,
      certainty: d.rel ? 'traditional' : 'medium',
      source_ids: d.openiti ? ['wikidata', 'openiti'] : ['wikidata'],
    };
  });

  const sacred = SACRED.map(([fig, title, refs, s], i) => ({
    id: `sacred-${fig}`,
    order: i + 1,
    figure_id: fig,
    title: L(title[0], title[1]),
    quran_refs: refs,
    religious: true,
    summary: L(s[0], s[1]),
    reviewed_by: null,
    ...AGENT,
    certainty: 'traditional',
    source_ids: ['quran'],
  }));

  const write = (/** @type {string} */ t, /** @type {unknown[]} */ rows) =>
    writeFileSync(join(ROOT, 'data', `${t}.json`), JSON.stringify(rows, null, 2) + '\n');
  write('sources', sources);
  write('events', events);
  write('figures', figures);
  write('documents', documents);
  write('images', images);
  write('sacred_sequence', sacred);
  console.log(
    `sources ${sources.length}, events ${events.length}, figures ${figures.length}, documents ${documents.length}, images ${images.length}, sacred ${sacred.length}`,
  );
  if (gaps.length) console.log('GAPS:\n' + gaps.join('\n'));
}

await main();
