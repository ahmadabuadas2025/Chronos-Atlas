/**
 * The data model: one source of truth (Zod) for validation and TypeScript types.
 *
 * Every table is an array of records in data/<table>.json. Records carry provenance
 * (who created them, human or agent; review status; certainty; sources), so AI agents
 * can propose records later without schema changes: an agent writes review_status
 * "draft" with created_by "agent" and its model name, and a human verifies or approves.
 *
 * Postgres mapping (later): one table per key below; localized fields flatten to
 * <field>_en / <field>_ar / <field>_ar_reviewed columns; `when` to start/end columns.
 * See docs/rag-plan.md.
 */
import { z } from 'zod';
import { certaintyLevels } from '@/lib/design/labels';
import { colors, type ColorToken } from '@/lib/design/tokens';
import {
  EARLY_MIN_YEAR,
  MAX_YEARS_AGO,
  MIN_YEAR,
  PRESENT_YEAR,
  ZONE_BOUNDARY_YEARS_AGO,
} from '@/lib/time/types';

// ---------- Primitives ----------

/** Our own stable IDs: lowercase kebab-case slugs. Never reused, never renamed. */
export const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be a kebab-case slug');
export const wikidataQid = z.string().regex(/^Q[1-9]\d*$/, 'must be a Wikidata QID like Q2277');
/** OpenITI text or author URI, e.g. 0310Tabari.Tarikh */
export const openitiId = z.string().regex(/^\d{4}[A-Za-z]+(?:\.[A-Za-z0-9]+){0,2}$/);
/** Qur'an reference only (never the text): "2:30-38", "71:1-28", "33:40". */
export const quranRef = z
  .string()
  .regex(/^(?:[1-9]\d?|10\d|11[0-4]):[1-9]\d{0,2}(?:-[1-9]\d{0,2})?$/);
const httpsUrl = z.url({ protocol: /^https$/ });

/** Every user-facing data string: both languages, and its own Arabic review flag. */
export const localized = z
  .object({ en: z.string().trim().min(1), ar: z.string().trim().min(1), ar_reviewed: z.boolean() })
  .strict();

/**
 * A name imported from a dataset: the Arabic may be missing (null) and is then flagged for
 * human translation in docs/arabic-review.md; it is never machine-translated. The UI shows
 * the English name, marked as English, until the Arabic is supplied.
 */
export const importedName = z
  .object({
    en: z.string().trim().min(1),
    ar: z.string().trim().min(1).nullable(),
    ar_reviewed: z.boolean(),
  })
  .strict()
  .refine((n) => n.ar !== null || !n.ar_reviewed, 'a missing Arabic name cannot be reviewed');

export const certainty = z.enum(certaintyLevels);
export const colorToken = z.enum(Object.keys(colors) as [ColorToken, ...ColorToken[]]);

// ---------- Time ----------

/** Calendar year: integer, BCE negative, no year 0, inside 5000 BCE … 2026. */
export const calendarYear = z
  .number()
  .int()
  .refine((y) => y !== 0, 'there is no year 0')
  .refine(
    (y) => y >= MIN_YEAR && y <= PRESENT_YEAR,
    `year must be within ${MIN_YEAR} … ${PRESENT_YEAR}`,
  );

/** Years before present, for deep time only (older than 5000 BCE). */
export const deepYearsAgo = z
  .number()
  .positive()
  .refine(
    (n) => n > ZONE_BOUNDARY_YEARS_AGO,
    'years-ago values are for deep time (older than 5000 BCE)',
  )
  .refine((n) => n <= MAX_YEARS_AGO, `must not be older than ${MAX_YEARS_AGO} years`);

/**
 * A moment with an optional uncertainty range. `earliest`/`latest` are in the same unit
 * as the value: years for { year }, years ago for { ago } (so earliest ≥ value ≥ latest there).
 */
export const timeValue = z.union([
  z
    .object({
      year: calendarYear,
      earliest: calendarYear.optional(),
      latest: calendarYear.optional(),
    })
    .strict()
    .refine(
      (v) => (v.earliest ?? v.year) <= v.year && v.year <= (v.latest ?? v.year),
      'need earliest ≤ year ≤ latest',
    ),
  z
    .object({
      ago: deepYearsAgo,
      earliest: z.number().positive().optional(),
      latest: z.number().positive().optional(),
    })
    .strict()
    .refine(
      (v) => (v.earliest ?? v.ago) >= v.ago && v.ago >= (v.latest ?? v.ago),
      'need earliest ≥ ago ≥ latest (years ago)',
    ),
]);
export type TimeValue = z.infer<typeof timeValue>;

/** Years before 2026 for a time value (comparable across both units). */
export function timeValueYearsAgo(
  v: TimeValue,
  bound: 'value' | 'earliest' | 'latest' = 'value',
): number {
  if ('ago' in v) return bound === 'value' ? v.ago : (v[bound] ?? v.ago);
  const y = bound === 'value' ? v.year : (v[bound] ?? v.year);
  return PRESENT_YEAR - (y < 0 ? y + 1 : y);
}

export const pointWhen = z.object({ kind: z.literal('point'), at: timeValue }).strict();
export const spanWhen = z
  .object({ kind: z.literal('span'), start: timeValue, end: timeValue })
  .strict()
  .refine(
    (w) => timeValueYearsAgo(w.start) >= timeValueYearsAgo(w.end),
    'span must start before it ends',
  );
export const when = z.union([pointWhen, spanWhen]);
export type When = z.infer<typeof when>;

/** A span in calendar years only (polity validity, border snapshots, country periods). */
export const yearSpan = z
  .object({ start: calendarYear, end: calendarYear })
  .strict()
  .refine((s) => s.start <= s.end, 'start must not be after end');

// ---------- Provenance ----------

/**
 * `agent_verified`: written by the Historian agents and checked by their verifier and the
 * agent-checks CI jobs (agents/README.md), not yet by a person. Shown with an "AI-verified"
 * badge; HIDE_AGENT_RECORDS=1 hides them all. Never used for religious records.
 */
export const reviewStatus = z.enum(['draft', 'agent_verified', 'verified', 'approved', 'rejected']);
export type ReviewStatus = z.infer<typeof reviewStatus>;

const provenanceFields = {
  created_by: z.enum(['human', 'agent']),
  /** Model that created the record, when created_by is "agent" (e.g. "claude-opus-5-5"). */
  agent_model: z.string().min(1).nullable(),
  /** Person who verified/approved the record. */
  verified_by: z.string().min(1).nullable(),
  review_status: reviewStatus,
  updated_at: z.iso.date(),
};

const sourcedFields = {
  ...provenanceFields,
  certainty,
  /** At least one source, always. */
  source_ids: z.array(slug).min(1, 'every record needs at least one source'),
};

type Prov = {
  created_by: 'human' | 'agent';
  agent_model: string | null;
  verified_by: string | null;
  review_status: ReviewStatus;
};
function checkProvenance(r: Prov, ctx: z.RefinementCtx) {
  if (r.created_by === 'agent' && !r.agent_model)
    ctx.addIssue({
      code: 'custom',
      path: ['agent_model'],
      message: 'agent-created records name their model',
    });
  if (r.created_by === 'human' && r.agent_model)
    ctx.addIssue({
      code: 'custom',
      path: ['agent_model'],
      message: 'human-created records have no agent_model',
    });
  if (r.review_status === 'agent_verified' && r.created_by !== 'agent')
    ctx.addIssue({
      code: 'custom',
      path: ['review_status'],
      message: 'only agent-created records are agent_verified',
    });
  if ((r.review_status === 'verified' || r.review_status === 'approved') && !r.verified_by)
    ctx.addIssue({
      code: 'custom',
      path: ['verified_by'],
      message: 'verified/approved records name the verifier',
    });
}

// ---------- Tables ----------

export const source = z
  .object({
    id: slug,
    kind: z.enum(['book', 'article', 'dataset', 'database', 'web', 'scripture', 'reference']),
    title: z.string().min(1),
    authors: z.array(z.string().min(1)).default([]),
    year: z.number().int().nullable(),
    publisher: z.string().min(1).nullable(),
    url: httpsUrl.nullable(),
    doi: z
      .string()
      .regex(/^10\.\d{4,9}\/\S+$/)
      .nullable(),
    /** Required for datasets/databases (CC BY, CC0, …). */
    license: z
      .object({ name: z.string().min(1), url: httpsUrl })
      .strict()
      .nullable(),
    /** Version or release of a dataset. */
    version: z.string().min(1).nullable(),
    accessed: z.number().int().min(1990).max(2100),
    /**
     * The historiographical tradition it belongs to, for the events' balance rules: classical
     * Islamic chronicles (al-Ṭabarī, Ibn al-Athīr, Ibn Kathīr, Ibn Khaldūn) and Western
     * reference works (Britannica, Oxford, Cambridge, UNESCO). Null: neither (datasets, papers).
     */
    tradition: z.enum(['islamic', 'western']).nullable().default(null),
    ...provenanceFields,
  })
  .strict()
  .superRefine((s, ctx) => {
    checkProvenance(s, ctx);
    if ((s.kind === 'dataset' || s.kind === 'database') && !s.license)
      ctx.addIssue({
        code: 'custom',
        path: ['license'],
        message: 'datasets must record their license',
      });
    if (!s.url && !s.doi)
      ctx.addIssue({ code: 'custom', path: ['url'], message: 'a source needs a URL or DOI' });
  });

/** A capital, with the years it served (Wikidata P36 and its qualifiers). */
export const capital = z
  .object({
    name: importedName,
    lon: z.number().min(-180).max(180),
    lat: z.number().min(-90).max(90),
    valid: yearSpan,
    wikidata_qid: wikidataQid,
  })
  .strict();

export const polity = z
  .object({
    id: slug,
    name: importedName,
    kind: z.enum([
      'empire',
      'kingdom',
      'caliphate',
      'sultanate',
      'dynasty',
      'republic',
      'confederation',
      'city-states',
      'province',
      'other',
    ]),
    /** Overall span covered by our border snapshots. */
    valid: yearSpan,
    color: colorToken.nullable(),
    capitals: z.array(capital).default([]),
    wikidata_qid: wikidataQid.nullable(),
    seshat_id: z.string().min(1).nullable(),
    /** Official languages (Wikidata P37), for the country view; empty = [NO DATA]. */
    languages: z.array(z.object({ qid: wikidataQid, name: importedName }).strict()).default([]),
    ...sourcedFields,
  })
  .strict()
  .superRefine(checkProvenance);

export const borderSnapshot = z
  .object({
    id: slug,
    polity_id: slug,
    valid: yearSpan,
    /** Feature id in public/data/geo/borders-lod{0,1,2}.geojson. */
    feature_id: slug,
    ...sourcedFields,
  })
  .strict()
  .superRefine(checkProvenance);

const textFields = {
  /** Short text for cards and tooltips; also the first chunk for retrieval. */
  summary: localized,
  /** Longer prose, suitable for embedding later. Null until written. */
  body: localized.nullable(),
};

export const eventCategory = z.enum([
  'cosmic',
  'geologic-era',
  'life',
  'human-origins',
  'political',
  'military',
  'religious',
  'treaty',
  'cultural',
  'migration',
]);

/** The continent rows of the civilizations lane and the events' regions (the owner's grouping). */
export const continents = ['asia', 'west-asia', 'africa', 'europe', 'americas', 'oceania'] as const;
export type Continent = (typeof continents)[number];

/** What kind of change an event is (the events panel's category filter and colours). */
export const eventTopics = [
  'politics-war',
  'religion',
  'science-technology',
  'culture-art',
  'economy-trade',
  'exploration',
  'disaster',
] as const;
export type EventTopic = (typeof eventTopics)[number];

/** Where an event belongs on the continent rows; `world` for global ones. */
export const eventRegions = [...continents, 'world'] as const;

/** One source's words for a fact of an event (as published, untranslated). */
export const eventEvidence = z
  .object({
    source_id: slug,
    locator: z.string().trim().min(1).nullable(),
    quote: z.string().trim().min(1),
  })
  .strict();

export const event = z
  .object({
    id: slug,
    title: localized,
    when,
    category: eventCategory,
    /** `dev`: a development over a dated range (early centuries), not a single event. */
    type: z.enum(['event', 'dev']).default('event'),
    topic: z.enum(eventTopics).nullable().default(null),
    regions: z.array(z.enum(eventRegions)).default([]),
    /**
     * Rank within its century (scripts/data/rank-events.mjs): 1 = top 10, 2 = top 30, 3 = the
     * rest. Null for deep-time events. `score` is the ranking vote it came from.
     */
    tier: z.union([z.literal(1), z.literal(2), z.literal(3)]).nullable().default(null),
    score: z.number().min(0).nullable().default(null),
    /** Wikipedias covering it (Wikidata sitelinks), one input of the score. */
    sitelinks: z.number().int().min(0).nullable().default(null),
    /** One of the owner's seed anchors (data/raw/events_seed_anchors.csv): always kept. */
    anchor: z.boolean().default(false),
    /** Contested: neutral wording and at least two sources with differing perspectives. */
    sensitive: z.boolean().default(false),
    evidence: z.array(eventEvidence).default([]),
    document_ids: z.array(slug).default([]),
    /** Focus tags: "islam", "prophets", "deep-time", … */
    tags: z.array(slug).default([]),
    /** 1 (minor) … 5 (world-defining); ranks the top-events window. */
    importance: z.number().int().min(1).max(5),
    religious: z.boolean(),
    /** Qur'an references (never the text; the UI fetches it from api.alquran.cloud). */
    quran_refs: z.array(quranRef).default([]),
    polity_ids: z.array(slug).default([]),
    figure_ids: z.array(slug).default([]),
    /**
     * Where it happened. From Wikidata (the event's P625, else its location's P276 → P625;
     * scripts/data/fetch-event-places.mjs), or from a cited source (`source_id` + where in it
     * the point is given) when Wikidata is wrong. Null when unknown, or when the two Wikidata
     * points disagree (docs/data-gaps.md).
     */
    place: z
      .object({
        name: importedName.nullable(),
        lon: z.number().min(-180).max(180),
        lat: z.number().min(-90).max(90),
        /** `region`: the point stands for an area (Levant, Mesopotamia…), not a site. */
        scale: z.enum(['site', 'region']).default('site'),
        /** Certainty of the location itself, when it differs from the event's. */
        certainty: certainty.nullable().default(null),
        source: z.union([
          z.object({ wikidata: wikidataQid, property: z.enum(['P625', 'P276']) }).strict(),
          z.object({ source_id: slug, locator: z.string().min(1) }).strict(),
        ]),
        /**
         * Outline of a region (public/data/regions/<id>.json, built by
         * scripts/data/build-event-regions.mjs from a cited dataset). The camera fits `bbox`
         * ([west, south, east, north]) and the map draws the outline while the event is open.
         */
        region: z
          .object({
            id: slug,
            bbox: z.tuple([
              z.number().min(-180).max(180),
              z.number().min(-90).max(90),
              z.number().min(-180).max(180),
              z.number().min(-90).max(90),
            ]),
            source_id: slug,
            feature: z.string().min(1),
            /**
             * `outline`: a boundary drawn by the source. `hull`: the concave hull of the places
             * the source assigns to the region (al-Ṯurayyā provinces), an approximation.
             */
            method: z.enum(['outline', 'hull']).default('outline'),
          })
          .strict()
          .nullable()
          .default(null),
      })
      .strict()
      .nullable(),
    /** Timeline colour for era bands. */
    color: colorToken.nullable(),
    wikidata_qid: wikidataQid.nullable(),
    ...textFields,
    ...sourcedFields,
  })
  .strict()
  .superRefine(checkProvenance);

/** Whose chronology a dating view follows (shown in the Prophets lane tooltip). */
export const datingTradition = z.enum(['scholarly', 'biblical', 'jewish', 'christian']);

/** One source's dating of a figure whose dates are traditional, in its own words. */
export const datingView = z
  .object({
    start: calendarYear,
    end: calendarYear,
    tradition: datingTradition,
    source_id: slug,
    /** Where in the source (e.g. a Wikipedia article and revision). */
    locator: z.string().trim().min(1),
    /** The source's words that give the date (as published, untranslated). */
    quote: z.string().trim().min(1),
  })
  .strict()
  .refine((v) => v.start <= v.end, 'start must not be after end');

/**
 * An approximate range for a figure known from tradition only, never shown as a historical
 * date. `start`/`end` cover every view (validator). A figure dated through a relative (Lūṭ,
 * Ibrāhīm's nephew) has `via` instead of views and the relative's range.
 */
export const datingRange = z
  .object({
    start: calendarYear,
    end: calendarYear,
    /** ʿĪsā: `end` closes his time on earth; no death date is shown. */
    on_earth: z.boolean().default(false),
    via: z
      .object({
        figure_id: slug,
        relation: z.enum(['son', 'father', 'brother', 'nephew', 'identified']),
        source_id: slug,
        locator: z.string().trim().min(1),
      })
      .strict()
      .nullable()
      .default(null),
    views: z.array(datingView).default([]),
    /** Where the sources disagree or a view gives no date. */
    note: localized.nullable().default(null),
  })
  .strict();

/**
 * A place linked to a prophet in the Qur'an (medium certainty) or in tradition only (low):
 * a gold star on the map. Coordinates from Wikidata (P625 of `coords.wikidata`; with two items,
 * the midpoint, explained in `note`).
 */
export const traditionalPlace = z
  .object({
    id: slug,
    name: localized,
    lon: z.number().min(-180).max(180),
    lat: z.number().min(-90).max(90),
    coords: z.object({ wikidata: z.array(wikidataQid).min(1).max(2) }).strict(),
    scale: z.enum(['site', 'region']),
    basis: z.enum(['quran', 'tradition']),
    quran_refs: z.array(quranRef).default([]),
    source_id: slug,
    locator: z.string().trim().min(1).nullable(),
    certainty: z.enum(['medium', 'low']),
    note: localized.nullable().default(null),
  })
  .strict();

export const figure = z
  .object({
    id: slug,
    name: localized,
    kind: z.enum(['prophet', 'ruler', 'scholar', 'military', 'other']),
    /** A Companion of the Prophet ﷺ, whatever their kind (ruler, general, scholar…). */
    is_companion: z.boolean(),
    roles: z.array(slug).default([]),
    gender: z.enum(['male', 'female']),
    // No honorific field: it is derived by one rule (lib/figures/honorific.ts).
    born: timeValue.nullable(),
    died: timeValue.nullable(),
    /**
     * How the life dates are known: 'historical' (from historical record, even if a year is
     * approximate: see `earliest`/`latest`), 'traditional' (from tradition only: an
     * approximate `dating_range` from cited sources, drawn as a faint band and a hollow dot)
     * or 'unknown' (no date in any source: placed by order only). Null: not stated.
     */
    dating: z.enum(['historical', 'traditional', 'unknown']).nullable().default(null),
    dating_range: datingRange.nullable().default(null),
    /** Places linked to a prophet (map stars). */
    traditional_places: z.array(traditionalPlace).default([]),
    polity_ids: z.array(slug).default([]),
    /** Reigns (Wikidata P39 "position held" with start/end), mapped to our polities. */
    reigns: z
      .array(z.object({ polity_id: slug, valid: yearSpan, title_qid: wikidataQid }).strict())
      .default([]),
    tags: z.array(slug).default([]),
    /** Always null for prophets and companions (enforced). */
    image_id: slug.nullable(),
    religious: z.boolean(),
    wikidata_qid: wikidataQid.nullable(),
    openiti_id: openitiId.nullable(),
    /**
     * Wikidata sitelink count (articles across Wikipedias and sister projects), with the
     * date read. Orders the Key figures panel only; not a claim about importance.
     */
    sitelinks: z
      .object({ count: z.number().int().nonnegative(), retrieved: z.iso.date() })
      .strict()
      .nullable()
      .default(null),
    ...textFields,
    ...sourcedFields,
  })
  .strict()
  .superRefine(checkProvenance);

export const documentRecord = z
  .object({
    id: slug,
    title: localized,
    kind: z.enum([
      'treaty',
      'letter',
      'chronicle',
      'biography',
      'inscription',
      'charter',
      'scripture-reference',
      'other',
    ]),
    when: when.nullable(),
    author_figure_id: slug.nullable(),
    /** ISO 639 code of the original language. */
    language: z.string().regex(/^[a-z]{2,3}$/),
    /** References only; Qur'an text is never stored. */
    quran_refs: z.array(quranRef).default([]),
    religious: z.boolean(),
    tags: z.array(slug).default([]),
    wikidata_qid: wikidataQid.nullable(),
    openiti_id: openitiId.nullable(),
    ...textFields,
    ...sourcedFields,
  })
  .strict()
  .superRefine(checkProvenance);

export const image = z
  .object({
    id: slug,
    /** Wikimedia Commons file name. */
    file: z.string().min(1),
    page_url: httpsUrl,
    thumb_url: httpsUrl,
    alt: localized,
    credit: z.string().min(1),
    license: z.object({ name: z.string().min(1), url: httpsUrl.nullable() }).strict(),
    subject: z
      .object({ kind: z.enum(['figure', 'event', 'polity', 'document']), id: slug })
      .strict(),
    ...sourcedFields,
  })
  .strict()
  .superRefine(checkProvenance);

export const stat = z
  .object({
    id: slug,
    metric: z.enum(['area', 'population', 'cities', 'gdp']),
    scope: z.object({ kind: z.enum(['world', 'polity', 'country']), id: slug.nullable() }).strict(),
    at: when,
    value: z.number(),
    range: z.object({ low: z.number(), high: z.number() }).strict().nullable(),
    unit: z.enum(['km2', 'people', 'count', 'usd-1990']),
    method: z.enum(['reported', 'computed', 'estimated']),
    ...sourcedFields,
  })
  .strict()
  .superRefine(checkProvenance);

export const countryPeriod = z
  .object({
    id: slug,
    /** Lowercase ISO 3166-1 alpha-3 of the modern country. */
    iso: z.string().regex(/^[a-z]{3}$/),
    polity_id: slug.nullable(),
    name: importedName,
    valid: yearSpan,
    /**
     * Share of the modern country's area the polity covered, per Cliopatria row:
     * [start, end, share 0…1] (scripts/data/country-coverage.mjs, turf at the coarse level).
     */
    coverage: z
      .array(z.tuple([z.number().int(), z.number().int(), z.number().min(0).max(1)]))
      .min(1),
    /**
     * Ids of the country's capitals (historical_capitals, or `<iso>-modern-capital`) inside the
     * polity's territory at some time in the period. A polity that holds one is a ruling period
     * even below the 15% area share.
     */
    holds: z.array(slug).default([]),
    summary: localized.nullable(),
    ...sourcedFields,
  })
  .strict()
  .superRefine(checkProvenance);

/**
 * A band on the timeline's focus-mode era lane (Islamic focus: Prophetic era, Rashidun, …).
 * Overlapping bands are drawn on parallel rows. Dates are the conventional ones; where the
 * cited item disagrees, the record says so in `note` and docs/data-gaps.md.
 */
export const eraBand = z
  .object({
    id: slug,
    focus: z.enum(['islam']),
    name: localized,
    valid: yearSpan,
    wikidata_qid: wikidataQid.nullable(),
    color: colorToken,
    religious: z.boolean(),
    note: localized.nullable(),
    ...sourcedFields,
  })
  .strict()
  .superRefine(checkProvenance);

/**
 * A polity marked as Muslim-ruled in the Islamic focus (scripts/data/fetch-muslim-rule.mjs):
 * its Wikidata official religion (P3075) is Islam or a branch, or all its P140 values are.
 */
export const muslimRule = z
  .object({
    id: slug,
    polity_id: slug,
    wikidata_qid: wikidataQid.nullable(),
    /**
     * Why the polity counts as Muslim-ruled: a Wikidata claim (every official religion, or
     * every religion, Islamic) and/or a dynasty in a cited reference work (Bosworth 1996:
     * entry number, line and page; `note` when it covers only part of the polity).
     */
    basis: z
      .array(
        z.discriminatedUnion('kind', [
          z
            .object({
              kind: z.literal('wikidata'),
              property: z.enum(['P3075', 'P140']),
              values: z.array(wikidataQid).min(1),
            })
            .strict(),
          z
            .object({
              kind: z.literal('source'),
              source_id: slug,
              locator: z.string().min(1),
              note: z.string().min(1).nullable(),
            })
            .strict(),
        ]),
      )
      .min(1),
    ...sourcedFields,
  })
  .strict()
  .superRefine(checkProvenance)
  .superRefine((r, ctx) => {
    for (const b of r.basis)
      if (b.kind === 'source' && !r.source_ids.includes(b.source_id))
        ctx.addIssue({ code: 'custom', message: `basis cites ${b.source_id}, not in source_ids` });
      else if (b.kind === 'wikidata' && !r.source_ids.includes('wikidata'))
        ctx.addIssue({ code: 'custom', message: 'Wikidata basis without the wikidata source' });
  });

/**
 * A place marked on the map in a focus mode (Islamic focus: Mecca, Medina, Jerusalem, …),
 * shown from `start` (the evidence in `start_source`), under the name in force at the time.
 */
export const focusPlace = z
  .object({
    id: slug,
    focus: z.enum(['islam']),
    name: localized,
    /** Earlier names, each for its span (Byzantium, Constantinople; Yathrib). */
    names: z.array(z.object({ start: calendarYear, end: calendarYear, name: localized }).strict()),
    lon: z.number().min(-180).max(180),
    lat: z.number().min(-90).max(90),
    wikidata_qid: wikidataQid,
    start: calendarYear,
    start_source: z.object({ source_id: slug, detail: z.string().min(1) }).strict(),
    /**
     * How the start is shown when the year itself is only a placement (Mecca: "6th century";
     * `start` 501 stays for the map). Null = show the year.
     */
    start_label: localized.nullable().default(null),
    /**
     * Shown in the place's tooltip (Mecca: existed before its first mention). `religious`
     * notes are hidden in production until the record is approved.
     */
    note: z.object({ text: localized, religious: z.boolean() }).strict().nullable().default(null),
    ...sourcedFields,
  })
  .strict()
  .superRefine(checkProvenance);

/** A capital of a modern country in some period (scripts/data/fetch-historical-capitals.mjs). */
export const historicalCapital = z
  .object({
    id: slug,
    iso: z.string().regex(/^[a-z]{3}$/),
    name: importedName,
    wikidata_qid: wikidataQid,
    lon: z.number().min(-180).max(180),
    lat: z.number().min(-90).max(90),
    /** Wikidata P1376 ("capital of") targets: the evidence that it was a capital; may be empty. */
    capital_of: z.array(wikidataQid),
    /**
     * When it was a capital: each period is a state that had it as capital (Wikidata claim
     * span, or a cited source for sites Wikidata lacks). The capital rule of the country
     * periods applies only inside these; none = never counts. from/to = the envelope.
     */
    capital_from: calendarYear.nullable(),
    capital_to: calendarYear.nullable(),
    capital_periods: z.array(
      z
        .object({
          start: calendarYear,
          end: calendarYear,
          of: z.string().min(1),
          source: z.object({ source_id: slug, detail: z.string().min(1) }).strict(),
          /**
           * Polities (ids) the source names as ruling from here in this period, counted even
           * when their coarse Cliopatria shape misses the point (Avaris for the Hyksos).
           */
          polity_ids: z.array(slug).min(1).optional(),
        })
        .strict(),
    ),
    ...sourcedFields,
  })
  .strict()
  .superRefine(checkProvenance);

export const sacredEntry = z
  .object({
    id: slug,
    order: z.number().int().positive(),
    /** The person of this step; null for an event such as the Creation. */
    figure_id: slug.nullable(),
    /**
     * `quran`: told in the Qur'an (quran_refs required). `tradition`: known from hadith or
     * the stories-of-the-prophets literature, not the Qur'an (e.g. Shith); needs a source
     * other than the Qur'an and no Qur'an references.
     */
    basis: z.enum(['quran', 'tradition']).default('quran'),
    title: localized,
    /** No dates: the sacred lane is ordered, not dated. */
    quran_refs: z.array(quranRef),
    religious: z.literal(true),
    summary: localized,
    /**
     * Where the order comes from: the chapter of the step in an ordered work (Ibn Kathīr's
     * Qaṣaṣ al-Anbiyāʾ, `locator` = volume:page of the cited edition). Null when the order is
     * the Qur'an's own (the Creation first, Muhammad as the seal of the prophets, 33:40).
     */
    order_source: z
      .object({ source_id: slug, locator: z.string().min(1) })
      .strict()
      .nullable()
      .default(null),
    /** The place in the sequence is uncertain (shown as "order uncertain"). */
    order_uncertain: z.boolean().default(false),
    /** A scholarly caveat shown with the step (e.g. a debated prophethood). */
    note: localized.nullable().default(null),
    /** Scholar who reviewed the entry; required before it is published. */
    reviewed_by: z.string().min(1).nullable(),
    ...sourcedFields,
  })
  .strict()
  .superRefine(checkProvenance)
  .superRefine((s, ctx) => {
    if (s.order_source && !s.source_ids.includes(s.order_source.source_id))
      ctx.addIssue({
        code: 'custom',
        path: ['order_source'],
        message: 'the order source must be one of source_ids',
      });
    if (s.basis === 'quran' && !s.quran_refs.length)
      ctx.addIssue({
        code: 'custom',
        path: ['quran_refs'],
        message: "a Qur'an-based step needs quran_refs",
      });
    if (s.basis === 'tradition') {
      if (s.quran_refs.length)
        ctx.addIssue({
          code: 'custom',
          path: ['quran_refs'],
          message: "a tradition-based step cites no Qur'an refs",
        });
      if (!s.source_ids.some((id) => id !== 'quran'))
        ctx.addIssue({
          code: 'custom',
          path: ['source_ids'],
          message: "a tradition-based step needs a non-Qur'an source",
        });
    }
  });

/**
 * Retrieval chunks of source texts (designed, not populated yet; see docs/rag-plan.md).
 * `locator` points into the source: a page, a verse ("2:255"), an OpenITI milestone.
 */
export const sourceChunk = z
  .object({
    id: slug,
    source_id: slug,
    chunk_text: z.string().min(1),
    lang: z.enum(['en', 'ar']),
    locator: z.string().min(1),
    ...provenanceFields,
  })
  .strict();

/**
 * A story (phase 12): a sequence of map/time states. A step's caption is never written here:
 * it comes from the record the step refers to (an event's title and summary, an era band's
 * or a polity's name), so every caption is as sourced as that record. A step whose record is
 * hidden (a religious draft) is left out until the record is approved.
 */
export const storyStep = z
  .object({
    id: slug,
    ref: z.discriminatedUnion('table', [
      z.object({ table: z.literal('events'), id: slug }).strict(),
      z.object({ table: z.literal('era_bands'), id: slug }).strict(),
      z.object({ table: z.literal('polities'), id: slug }).strict(),
      z.object({ table: z.literal('deep_time_stages'), id: slug }).strict(),
    ]),
    /** When to show; default: the record's start. */
    at: timeValue.nullable().default(null),
    /** Camera (world map only); default: the event's place, else no move. */
    camera: z
      .object({
        lon: z.number().min(-180).max(180),
        lat: z.number().min(-85).max(85),
        zoom: z.number().min(0).max(12),
      })
      .strict()
      .nullable()
      .default(null),
    focus: z.enum(['all', 'islam', 'prophets']).nullable().default(null),
    /** Outline this polity on the map (and say whose it is). */
    polity_id: slug.nullable().default(null),
  })
  .strict();

export const story = z
  .object({
    id: slug,
    title: localized,
    steps: z.array(storyStep).min(2),
    ...sourcedFields,
  })
  .strict()
  .superRefine(checkProvenance);

/**
 * A stage of the deep-time scenes (components/deepTime/scenes): when it begins, its caption
 * and the exact words of the sources behind it. A stage lasts until the next stage of the
 * timeline begins; a `moment` stage (first light) is shown only at its exact time.
 */
export const deepTimeStage = z
  .object({
    id: slug,
    scene: z.enum(['cosmos', 'earth-forming', 'changing-earth']),
    /** Years ago, with the published range where the science gives one. */
    start: timeValue.refine((v) => 'ago' in v, 'deep-time stages are dated in years ago'),
    moment: z.boolean().default(false),
    title: localized,
    caption: localized,
    /** Exact quotes for the caption's facts: one or more per source cited. */
    evidence: z
      .array(
        z
          .object({
            source_id: slug,
            locator: z.string().min(1).nullable(),
            quote: z.string().min(1),
          })
          .strict(),
      )
      .min(1),
    ...sourcedFields,
  })
  .strict()
  .superRefine((r, ctx) => {
    checkProvenance(r, ctx);
    for (const e of r.evidence)
      if (!r.source_ids.includes(e.source_id))
        ctx.addIssue({
          code: 'custom',
          path: ['evidence'],
          message: `evidence cites ${e.source_id}, not in source_ids`,
        });
  });

const evidenceList = z
  .array(
    z
      .object({
        source_id: slug,
        locator: z.string().min(1).nullable(),
        quote: z.string().min(1),
      })
      .strict(),
  )
  .min(1);

function checkEvidence(
  r: { evidence: { source_id: string }[]; source_ids: string[] },
  ctx: z.RefinementCtx,
) {
  for (const e of r.evidence)
    if (!r.source_ids.includes(e.source_id))
      ctx.addIssue({
        code: 'custom',
        path: ['evidence'],
        message: `evidence cites ${e.source_id}, not in source_ids`,
      });
}

const agoValue = timeValue.refine((v) => 'ago' in v, 'dated in years ago');
const lonLat = z
  .object({ lon: z.number().min(-180).max(180), lat: z.number().min(-90).max(90) })
  .strict();

/**
 * What the deep-time globe (scene C) shows besides the continents: colour shifts, white
 * glaciations, extinctions (a brief dimming), an impact, and markers at dated sites. Each is
 * its own sourced record; `event_id` links one to its Chronicle event where there is one.
 */
export const deepTimeEffect = z
  .object({
    id: slug,
    kind: z.enum(['oxygen', 'snowball', 'extinction', 'impact', 'site', 'route', 'region']),
    event_id: slug.nullable().default(null),
    /** When it shows: a point, or a span (start older than end). */
    start: agoValue,
    end: agoValue.nullable().default(null),
    title: localized,
    caption: localized,
    /**
     * Where (sites, impact, regions): today's coordinates from Wikidata (P625), and where the
     * place has moved with its plate, the position at the time from the plate model.
     */
    place: z
      .object({
        today: lonLat,
        then: lonLat.nullable().default(null),
        wikidata: wikidataQid,
      })
      .strict()
      .nullable()
      .default(null),
    /** A dashed line from one site to another (both `site` effects). */
    route: z.object({ from: slug, to: slug }).strict().nullable().default(null),
    evidence: evidenceList,
    ...sourcedFields,
  })
  .strict()
  .superRefine((r, ctx) => {
    checkProvenance(r, ctx);
    checkEvidence(r, ctx);
    const needsPlace = r.kind === 'site' || r.kind === 'impact' || r.kind === 'region';
    if (needsPlace !== (r.place !== null))
      ctx.addIssue({
        code: 'custom',
        path: ['place'],
        message: `${r.kind}: place ${needsPlace ? 'required' : 'not used'}`,
      });
    if ((r.kind === 'route') !== (r.route !== null))
      ctx.addIssue({
        code: 'custom',
        path: ['route'],
        message: 'route required for (only) kind route',
      });
  });

/**
 * "In sacred texts" beside a deep-time scene: Qur'an references only (the text is fetched
 * when shown, with credit), never merged into the scientific captions. Religious: hidden
 * until approved (reviewed_by).
 */
export const scriptureCard = z
  .object({
    id: slug,
    scene: z.enum(['cosmos', 'earth-forming', 'changing-earth']),
    title: localized,
    /** What the card says about itself (scripture, not scientific evidence). */
    note: localized,
    quran_refs: z.array(quranRef).min(1),
    religious: z.literal(true),
    reviewed_by: z.string().min(1).nullable(),
    ...sourcedFields,
  })
  .strict()
  .superRefine((r, ctx) => {
    checkProvenance(r, ctx);
    if (!r.source_ids.includes('quran'))
      ctx.addIssue({ code: 'custom', path: ['source_ids'], message: "cites the Qur'an (quran)" });
  });

/** A year before 5000 BCE is allowed here (early cultures and settlements): no year 0. */
const earlyYear = z
  .number()
  .int()
  .refine((y) => y !== 0, 'there is no year 0')
  .refine((y) => y >= EARLY_MIN_YEAR && y <= PRESENT_YEAR, 'year must be within 12000 BCE … 2026');

/**
 * Earliest civilizations (data/early_cultures.json): cultures and states as sequences per
 * region (Ubaid → Uruk → …), and early settlements. Each record carries the exact quote of
 * every source that dates it. Shown as bands in the timeline's civilizations lane (cultures and
 * states) and as points at their type site on the map, where the site's position is sourced.
 */
export const earlyCulture = z
  .object({
    id: slug,
    kind: z.enum(['culture', 'state', 'settlement']),
    region: z.enum([
      'mesopotamia',
      'egypt',
      'indus',
      'elam',
      'andes',
      'aegean',
      'nubia',
      'levant',
      'anatolia',
      'maya',
      'china',
      'arabia',
    ]),
    name: localized,
    /**
     * Calendar years. When the source gives the start as a range, `start` is its earliest year
     * and `start_latest` its latest (Ubaid: 6500–6200 BCE); the band is drawn from `start`.
     */
    valid: z
      .object({ start: earlyYear, start_latest: earlyYear.optional(), end: earlyYear })
      .strict()
      .refine((s) => s.start <= s.end, 'start must not be after end')
      .refine(
        (s) =>
          s.start_latest === undefined || (s.start < s.start_latest && s.start_latest <= s.end),
        'start_latest must fall after start and not after end',
      ),
    /** The site that names it or its main site; null when no position is sourced. */
    site: z
      .object({
        name: localized,
        lon: z.number().min(-180).max(180),
        lat: z.number().min(-90).max(90),
        /** Where the coordinates come from (a Wikidata item's P625, or a cited source). */
        wikidata_qid: wikidataQid.nullable(),
      })
      .strict()
      .nullable(),
    wikidata_qid: wikidataQid.nullable(),
    color: colorToken,
    note: localized.nullable(),
    evidence: evidenceList,
    ...sourcedFields,
  })
  .strict()
  .superRefine((r, ctx) => {
    checkProvenance(r, ctx);
    checkEvidence(r, ctx);
    if (r.kind === 'settlement' && !r.site)
      ctx.addIssue({ code: 'custom', path: ['site'], message: 'a settlement needs a site' });
  });

/** The continent rows of the civilizations overview lane (owner, 2026-12-31). */

/**
 * Civilizations overview (data/civilizations_overview.json): the main sequence per continent,
 * from antiquity to today, not every state. A start or end given as a range keeps both ends
 * (`start.latest`, `end.earliest`); `end: null` = continuing. Deep-time starts are years ago
 * (Aboriginal Australians). Each record links the Cliopatria polities it covers (`polity_ids`)
 * and quotes every source that dates it.
 */
/** How a civilization band is drawn: cultures and periods hatched and thin, states and empires solid. */
export const civilizationKinds = ['culture', 'state', 'empire', 'period'] as const;
export type CivilizationKind = (typeof civilizationKinds)[number];

export const civilizationOverview = z
  .object({
    id: slug,
    continent: z.enum(continents),
    /** culture (peoples, no state), state, empire, or period (an age, e.g. the Viking Age). */
    kind: z.enum(civilizationKinds),
    name: localized,
    start: z.union([
      z.object({ year: earlyYear, latest: earlyYear.optional() }).strict(),
      z.object({ ago: z.number().int().positive().max(3_000_000) }).strict(),
    ]),
    end: z.object({ year: earlyYear, earliest: earlyYear.optional() }).strict().nullable(),
    /** A wider overview record this one belongs to (same continent). */
    parent: slug.nullable(),
    polity_ids: z.array(slug),
    summary: localized,
    note: localized.nullable(),
    evidence: evidenceList.min(1, 'every date needs its quote'),
    ...sourcedFields,
  })
  .strict()
  .superRefine((r, ctx) => {
    checkProvenance(r, ctx);
    checkEvidence(r, ctx);
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message });
    const startYear = 'year' in r.start ? r.start.year : PRESENT_YEAR - r.start.ago;
    if ('year' in r.start && r.start.latest !== undefined && r.start.latest <= r.start.year)
      issue('start', 'start.latest must come after start.year');
    if (r.end) {
      if (r.end.year < startYear) issue('end', 'end must not come before start');
      if (r.end.earliest !== undefined && r.end.earliest >= r.end.year)
        issue('end', 'end.earliest must come before end.year');
      const startLate = 'year' in r.start ? (r.start.latest ?? r.start.year) : startYear;
      if (r.end.earliest !== undefined && r.end.earliest < startLate)
        issue('end', 'the end range must not overlap the start range');
    }
  });

export const tables = {
  sources: z.array(source),
  polities: z.array(polity),
  border_snapshots: z.array(borderSnapshot),
  events: z.array(event),
  figures: z.array(figure),
  documents: z.array(documentRecord),
  images: z.array(image),
  stats: z.array(stat),
  country_periods: z.array(countryPeriod),
  historical_capitals: z.array(historicalCapital),
  era_bands: z.array(eraBand),
  muslim_rule: z.array(muslimRule),
  focus_places: z.array(focusPlace),
  sacred_sequence: z.array(sacredEntry),
  stories: z.array(story),
  deep_time_stages: z.array(deepTimeStage),
  deep_time_effects: z.array(deepTimeEffect),
  scripture_cards: z.array(scriptureCard),
  early_cultures: z.array(earlyCulture),
  civilizations_overview: z.array(civilizationOverview),
} as const;

export type TableName = keyof typeof tables;
export type Source = z.infer<typeof source>;
export type Polity = z.infer<typeof polity>;
export type BorderSnapshot = z.infer<typeof borderSnapshot>;
export type AtlasEvent = z.infer<typeof event>;
export type Figure = z.infer<typeof figure>;
export type DatingRange = z.infer<typeof datingRange>;
export type DatingView = z.infer<typeof datingView>;
export type TraditionalPlace = z.infer<typeof traditionalPlace>;
export type AtlasDocument = z.infer<typeof documentRecord>;
export type AtlasImage = z.infer<typeof image>;
export type Stat = z.infer<typeof stat>;
export type CountryPeriod = z.infer<typeof countryPeriod>;
export type SacredEntry = z.infer<typeof sacredEntry>;
export type HistoricalCapital = z.infer<typeof historicalCapital>;
export type EraBand = z.infer<typeof eraBand>;
export type EarlyCulture = z.infer<typeof earlyCulture>;
export type CivilizationOverview = z.infer<typeof civilizationOverview>;
export type MuslimRule = z.infer<typeof muslimRule>;
export type FocusPlace = z.infer<typeof focusPlace>;
export type Story = z.infer<typeof story>;
export type DeepTimeStage = z.infer<typeof deepTimeStage>;
export type DeepTimeEffect = z.infer<typeof deepTimeEffect>;
export type ScriptureCard = z.infer<typeof scriptureCard>;
export type StoryStep = z.infer<typeof storyStep>;
export type SourceChunk = z.infer<typeof sourceChunk>;
export type Localized = z.infer<typeof localized>;
export type ImportedName = z.infer<typeof importedName>;
export type Capital = z.infer<typeof capital>;

export interface Dataset {
  sources: Source[];
  polities: Polity[];
  border_snapshots: BorderSnapshot[];
  events: AtlasEvent[];
  figures: Figure[];
  documents: AtlasDocument[];
  images: AtlasImage[];
  stats: Stat[];
  country_periods: CountryPeriod[];
  historical_capitals: HistoricalCapital[];
  era_bands: EraBand[];
  muslim_rule: MuslimRule[];
  focus_places: FocusPlace[];
  sacred_sequence: SacredEntry[];
  stories: Story[];
  deep_time_stages: DeepTimeStage[];
  deep_time_effects: DeepTimeEffect[];
  scripture_cards: ScriptureCard[];
  early_cultures: EarlyCulture[];
  civilizations_overview: CivilizationOverview[];
}
