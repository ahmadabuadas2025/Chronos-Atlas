// @ts-check
/**
 * Pictures for deep-time markers: the Wikidata item's P18 image, only when its Commons licence
 * is public domain or CC (checked here), with credit and licence. Each pick is listed by hand
 * with an alt text that says what the picture actually shows (a diagram, an artist's
 * impression, a satellite photo of the site); items without a fitting picture are left out
 * (the formation of the Earth's P18 is a 2025 satellite photo: not used).
 *
 *   node scripts/data/fetch-deep-time-images.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './cliopatria.mjs';
import { commons } from './wikidata.mjs';

const MODEL = 'claude-opus-5-5';
const TODAY = new Date().toISOString().slice(0, 10);
const UA = { 'user-agent': 'chronos-atlas-data-script/0.1 (open-source history atlas)' };

/** event id → Wikidata item and an alt text for what the P18 picture shows. */
const PICKS = {
  'big-bang': {
    qid: 'Q323',
    alt: {
      en: 'Diagram of the history of the universe from the Big Bang to today (NASA/WMAP)',
      ar: 'رسم بياني لتاريخ الكون من الانفجار العظيم حتى اليوم (ناسا/WMAP)',
    },
  },
  'k-pg': {
    qid: 'Q55811',
    alt: {
      en: "Artist's impression of an asteroid striking the Earth",
      ar: 'تصور فني لاصطدام كويكب بالأرض',
    },
  },
  'stone-tools': {
    qid: 'Q19833854',
    alt: {
      en: 'Satellite photo of Lake Turkana, Kenya; the Lomekwi site lies on its western shore',
      ar: 'صورة فضائية لبحيرة توركانا في كينيا؛ يقع موقع لوميكوي على شاطئها الغربي',
    },
  },
  'homo-sapiens': {
    qid: 'Q846913',
    alt: {
      en: 'Map showing the location of Jebel Irhoud in Morocco',
      ar: 'خريطة تبين موقع جبل إيغود في المغرب',
    },
  },
};

const OK = /^(public domain|pd\b|cc0|cc by(-sa)? \d)/i;

/**
 * Pictures chosen on Commons by file (no fitting P18): NASA / USGS public domain, ESO/ALMA
 * CC BY 4.0, and paleoart under CC BY / CC BY-SA. Licences are checked here like the P18 ones.
 */
const FILES = {
  'solar-system': {
    file: 'HL Tau protoplanetary disk.jpg',
    alt: {
      en: 'ALMA image of the dust disk around the young star HL Tauri, a solar system in the making',
      ar: 'صورة من مرصد ألما لقرص الغبار حول النجم الفتي إتش إل الثور، نظام شمسي في طور التكوّن',
    },
  },
  'first-life': {
    file: 'Living stromatolites, Shark Bay, Western Australia.png',
    alt: {
      en: 'Living stromatolites in Shark Bay, Australia: microbial mounds like those of early life',
      ar: 'ستروماتوليت حيّة في خليج القرش بأستراليا: أكوام ميكروبية تشبه آثار الحياة المبكرة',
    },
  },
  'great-oxidation': {
    file: 'Banded Iron Formation of Hamersley Range DSCN2938.jpg',
    alt: {
      en: 'Banded iron formation in the Hamersley Range, Australia: rock laid down as oxygen rose',
      ar: 'تكوين حديدي مخطّط في سلسلة هامرسلي بأستراليا: صخور ترسّبت مع ارتفاع الأكسجين',
    },
  },
  cambrian: {
    file: 'Anomalocaris canadensis.png',
    alt: {
      en: 'Reconstruction of Anomalocaris canadensis, a Cambrian predator (paleoart)',
      ar: 'إعادة تصوّر لأنومالوكاريس كندنسيس، مفترس من العصر الكمبري (رسم فني للحياة القديمة)',
    },
  },
  'dinosaurs-dawn': {
    file: 'Herrerasaurus ischigualastensis Illustration.jpg',
    alt: {
      en: 'Reconstruction of Herrerasaurus, an early dinosaur from Ischigualasto, Argentina (paleoart)',
      ar: 'إعادة تصوّر للهيريراصور، ديناصور مبكر من إيشيغوالاستو في الأرجنتين (رسم فني للحياة القديمة)',
    },
  },
  'white-sands-footprints': {
    file: 'Human fossil tracks at White Sands New Mexico.jpg',
    alt: {
      en: 'Fossil human footprints at White Sands, New Mexico (USGS photo)',
      ar: 'آثار أقدام بشرية متحجرة في وايت ساندز بنيومكسيكو (صورة هيئة المساحة الجيولوجية الأمريكية)',
    },
  },
};
const decode = (/** @type {string} */ s) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'");

const res = await fetch(
  `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims&ids=${Object.values(
    PICKS,
  )
    .map((p) => p.qid)
    .join('|')}`,
  { headers: UA },
);
const entities = (await res.json()).entities;

const eventsPath = join(ROOT, 'data', 'events.json');
const imagesPath = join(ROOT, 'data', 'images.json');
const events = JSON.parse(readFileSync(eventsPath, 'utf8'));
const images = JSON.parse(readFileSync(imagesPath, 'utf8'));
const byId = new Map(images.map((/** @type {any} */ i) => [i.id, i]));

/** @type {[string, { qid?: string, file?: string, alt: { en: string, ar: string } }][]} */
const all = [...Object.entries(PICKS), ...Object.entries(FILES)];
for (const [eventId, pick] of all) {
  const file = pick.file ?? entities[pick.qid ?? '']?.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
  if (!file) {
    console.warn(`${eventId}: ${pick.qid} has no P18`);
    continue;
  }
  await new Promise((ok) => setTimeout(ok, 3000)); // Commons rate limit
  const [c] = await commons([file]);
  if (!c?.page || !c.thumb || !OK.test(c.license)) {
    console.warn(`${eventId}: ${file} skipped (licence "${c?.license}")`);
    continue;
  }
  const id = `img-${eventId}`;
  const next = {
    id,
    file,
    page_url: c.page,
    thumb_url: c.thumb,
    alt: { ...pick.alt, ar_reviewed: false },
    credit: decode(c.artist || c.credit || 'Unknown author'),
    license: { name: c.license, url: c.licenseUrl },
    subject: { kind: 'event', id: eventId },
    created_by: 'agent',
    agent_model: MODEL,
    verified_by: null,
    review_status: 'draft',
    updated_at: TODAY,
    certainty: 'high',
    source_ids: ['wikimedia-commons'],
  };
  const prev = byId.get(id);
  const same =
    prev &&
    JSON.stringify({ ...prev, updated_at: 0 }) === JSON.stringify({ ...next, updated_at: 0 });
  byId.set(id, same ? prev : next);
  const ev = events.find((/** @type {any} */ e) => e.id === eventId);
  if (ev && pick.qid && !ev.wikidata_qid) {
    ev.wikidata_qid = pick.qid;
    ev.updated_at = TODAY;
  }
  console.log(`${eventId}: ${file} (${c.license})`);
}
writeFileSync(imagesPath, JSON.stringify([...byId.values()], null, 2) + '\n');
writeFileSync(eventsPath, JSON.stringify(events, null, 2) + '\n');
