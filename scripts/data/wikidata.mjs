// @ts-check
/**
 * Wikidata lookup helper for data authoring (CC0 data; no API key).
 *
 *   node scripts/data/wikidata.mjs search "Battle of Badr" "Hijra"
 *   node scripts/data/wikidata.mjs facts Q207011 Q190328 > out.json
 *
 * `facts` prints, per QID: en/ar labels, en description, and the dates/images we use
 * (P569 born, P570 died, P571 inception, P576 dissolved, P580 start, P582 end, P585 point
 * in time, P18 image), each date as { year, precision } in historical numbering (no year 0).
 */
const UA = 'chronos-atlas-data-script/0.1 (open-source history atlas)';
const API = 'https://www.wikidata.org/w/api.php';

const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

/** Polite GET: one request at a time, retrying on 429/503 with the server's Retry-After. */
async function get(/** @type {string} */ url) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.ok) {
      const json = await res.json();
      await sleep(300);
      // The API reports rate limits as a 200 with an error body.
      if (json?.error?.code === 'ratelimited' || json?.error?.code === 'maxlag') {
        await sleep(2000 * (attempt + 1));
        continue;
      }
      return json;
    }
    if (res.status !== 429 && res.status !== 503) throw new Error(`${res.status} ${url}`);
    await sleep(1000 * Number(res.headers.get('retry-after') ?? 2 ** attempt));
  }
  throw new Error(`gave up: ${url}`);
}

/** @param {Record<string,string>} params */
async function call(params) {
  return get(`${API}?${new URLSearchParams({ format: 'json', ...params })}`);
}

/** Wikidata time "+0632-06-08T00:00:00Z" -> year (negative = BCE). */
export function parseWikidataYear(time) {
  const m = /^([+-])(\d+)-/.exec(time);
  if (!m) return null;
  const y = Number(m[2]);
  return m[1] === '-' ? -y : y;
}

const DATE_PROPS = {
  P569: 'born',
  P570: 'died',
  P571: 'inception',
  P576: 'dissolved',
  P580: 'start',
  P582: 'end',
  P585: 'pointInTime',
};

/** @param {any} entity */
function summarize(entity) {
  /** @type {Record<string, any>} */
  const out = {
    qid: entity.id,
    en: entity.labels?.en?.value ?? null,
    ar: entity.labels?.ar?.value ?? null,
    description: entity.descriptions?.en?.value ?? null,
  };
  for (const [pid, name] of Object.entries(DATE_PROPS)) {
    const claims = entity.claims?.[pid] ?? [];
    const values = claims
      .filter((c) => c.rank !== 'deprecated' && c.mainsnak?.datavalue)
      .map((c) => ({
        year: parseWikidataYear(c.mainsnak.datavalue.value.time),
        precision: c.mainsnak.datavalue.value.precision,
        rank: c.rank,
      }));
    if (values.length) out[name] = values;
  }
  const coord = entity.claims?.P625?.find((c) => c.mainsnak?.datavalue)?.mainsnak.datavalue.value;
  if (coord) out.coords = { lat: coord.latitude, lon: coord.longitude };
  const img = entity.claims?.P18?.find((c) => c.mainsnak?.datavalue);
  if (img) out.image = img.mainsnak.datavalue.value;
  return out;
}

/** @param {string[]} qids */
export async function facts(qids) {
  const out = [];
  for (let i = 0; i < qids.length; i += 50) {
    const batch = qids.slice(i, i + 50);
    const json = await call({
      action: 'wbgetentities',
      ids: batch.join('|'),
      props: 'labels|descriptions|claims',
      languages: 'en|ar',
    });
    for (const q of batch) if (json.entities[q]) out.push(summarize(json.entities[q]));
  }
  return out;
}

/**
 * English and Arabic labels only (light: 50 items per request).
 * @param {string[]} qids
 * @returns {Promise<Record<string, { en: string | null; ar: string | null }>>}
 */
export async function labels(qids) {
  /** @type {Record<string, { en: string | null; ar: string | null }>} */
  const out = {};
  for (let i = 0; i < qids.length; i += 50) {
    const batch = qids.slice(i, i + 50);
    const json = await call({
      action: 'wbgetentities',
      ids: batch.join('|'),
      props: 'labels',
      languages: 'en|ar',
    });
    for (const q of batch) {
      const e = json.entities?.[q];
      out[q] = { en: e?.labels?.en?.value ?? null, ar: e?.labels?.ar?.value ?? null };
    }
  }
  return out;
}

/**
 * Capitals (P36) of items, with their start/end qualifiers (P580/P582), and each capital's
 * labels and coordinates (P625). Deprecated statements are skipped.
 * @param {string[]} qids
 */
export async function capitals(qids) {
  /** @type {Record<string, { qid: string; start: number | null; end: number | null; rank: string }[]>} */
  const byItem = {};
  for (let i = 0; i < qids.length; i += 50) {
    const batch = qids.slice(i, i + 50);
    const json = await call({ action: 'wbgetentities', ids: batch.join('|'), props: 'claims' });
    for (const q of batch) {
      const claims = json.entities?.[q]?.claims?.P36 ?? [];
      byItem[q] = claims
        .filter((/** @type {any} */ c) => c.rank !== 'deprecated' && c.mainsnak?.datavalue)
        .map((/** @type {any} */ c) => {
          const qual = (/** @type {string} */ prop) => {
            const t = c.qualifiers?.[prop]?.[0]?.datavalue?.value?.time;
            return t ? parseWikidataYear(t) : null;
          };
          return {
            qid: c.mainsnak.datavalue.value.id,
            start: qual('P580'),
            end: qual('P582'),
            rank: c.rank,
          };
        });
    }
  }
  const capQids = [
    ...new Set(
      Object.values(byItem)
        .flat()
        .map((c) => c.qid),
    ),
  ];
  /** @type {Record<string, { en: string | null; ar: string | null; lat: number; lon: number } | null>} */
  const places = {};
  for (let i = 0; i < capQids.length; i += 50) {
    const batch = capQids.slice(i, i + 50);
    const json = await call({
      action: 'wbgetentities',
      ids: batch.join('|'),
      props: 'labels|claims',
      languages: 'en|ar',
    });
    for (const q of batch) {
      const e = json.entities?.[q];
      const co = e?.claims?.P625?.find(
        (/** @type {any} */ c) => c.rank !== 'deprecated' && c.mainsnak?.datavalue,
      )?.mainsnak.datavalue.value;
      places[q] = co
        ? {
            en: e.labels?.en?.value ?? null,
            ar: e.labels?.ar?.value ?? null,
            lat: co.latitude,
            lon: co.longitude,
          }
        : null;
    }
  }
  return { byItem, places };
}

/**
 * Facts for English Wikipedia article titles (no search index needed).
 * @param {string[]} titles
 */
export async function byTitle(titles) {
  const out = [];
  for (let i = 0; i < titles.length; i += 50) {
    const batch = titles.slice(i, i + 50);
    const json = await call({
      action: 'wbgetentities',
      sites: 'enwiki',
      titles: batch.join('|'),
      props: 'labels|descriptions|claims|sitelinks',
      sitefilter: 'enwiki',
      languages: 'en|ar',
    });
    if (json.error) throw new Error(JSON.stringify(json.error));
    for (const e of Object.values(json.entities ?? {})) {
      const ent = /** @type {any} */ (e);
      if (ent.missing !== undefined) out.push({ title: ent.title, missing: true });
      else out.push({ title: ent.sitelinks?.enwiki?.title, ...summarize(ent) });
    }
  }
  return out;
}

/**
 * Resolve English Wikipedia titles (following redirects) to QIDs, then fetch facts.
 * @param {string[]} titles
 */
export async function byWikipedia(titles) {
  /** @type {Record<string,string>} */
  const qidFor = {};
  for (let i = 0; i < titles.length; i += 50) {
    const batch = titles.slice(i, i + 50);
    const json = await get(
      `https://en.wikipedia.org/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', redirects: '1', prop: 'pageprops', ppprop: 'wikibase_item', titles: batch.join('|') })}`,
    );
    /** @type {Record<string,string>} */
    const alias = {};
    for (const n of [...(json.query.normalized ?? []), ...(json.query.redirects ?? [])])
      alias[n.from] = n.to;
    const resolve = (/** @type {string} */ t) => (alias[t] ? resolve(alias[t]) : t);
    const pages = Object.values(json.query.pages).map((/** @type {any} */ pg) => [
      pg.title,
      pg.pageprops?.wikibase_item,
    ]);
    for (const t of batch) {
      const hit = pages.find(([title]) => title === resolve(t));
      if (hit?.[1]) qidFor[t] = hit[1];
    }
  }
  const found = await facts([...new Set(Object.values(qidFor))]);
  return titles.map((t) => ({
    title: t,
    ...(found.find((f) => f.qid === qidFor[t]) ?? { missing: true }),
  }));
}

/** @param {string} term */
export async function search(term) {
  const json = await call({
    action: 'wbsearchentities',
    search: term,
    language: 'en',
    limit: '3',
    type: 'item',
  });
  if (!json.search) throw new Error(JSON.stringify(json).slice(0, 300));
  return json.search.map((/** @type {any} */ s) => ({
    term,
    qid: s.id,
    label: s.label,
    description: s.description,
  }));
}

/**
 * Commons file metadata (licence, author) for an image file name.
 * @param {string[]} files
 */
export async function commons(files) {
  const out = [];
  for (const file of files) {
    const url = `https://commons.wikimedia.org/w/api.php?${new URLSearchParams({
      action: 'query',
      format: 'json',
      prop: 'imageinfo',
      iiprop: 'url|extmetadata',
      titles: `File:${file}`,
      iiurlwidth: '640',
    })}`;
    const json = await get(url);
    const page = Object.values(json.query.pages)[0];
    const info = /** @type {any} */ (page).imageinfo?.[0];
    const m = info?.extmetadata ?? {};
    const strip = (/** @type {string | undefined} */ s) =>
      (s ?? '')
        .replace(/<[^>]+>/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    out.push({
      file,
      page: info?.descriptionurl ?? null,
      thumb: info?.thumburl ?? null,
      license: strip(m.LicenseShortName?.value),
      licenseUrl: m.LicenseUrl?.value ?? null,
      artist: strip(m.Artist?.value),
      credit: strip(m.Credit?.value),
    });
  }
  return out;
}

if (
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop() ?? '')
) {
  const [cmd, ...args] = process.argv.slice(2);
  const run = {
    search: async () => {
      const out = [];
      for (const a of args) out.push(...(await search(a)));
      return out;
    },
    facts: () => facts(args),
    title: () => byTitle(args),
    wp: () => byWikipedia(args),
    commons: () => commons(args),
  }[cmd ?? ''];
  if (!run) {
    console.error(
      'usage: wikidata.mjs search <terms…> | title <enwiki titles…> | facts <QIDs…> | commons <files…>',
    );
    process.exit(1);
  }
  console.log(JSON.stringify(await run(), null, 1));
}
