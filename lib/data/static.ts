/**
 * StaticJsonSource: the DataSource over the JSON tables in /data (validated with Zod at load).
 * Server-side only (pages and server components); clients get the small results as props.
 */
import { calendarSpan, inCentury, type Century } from '@/lib/events/century';
import type { CenturyEvents, EventIndexEntry } from '@/lib/events/types';
import { shareAt } from '@/lib/country/logic';
import borderSnapshots from '@/data/border_snapshots.json';
import countryPeriods from '@/data/country_periods.json';
import eraBands from '@/data/era_bands.json';
import focusPlaces from '@/data/focus_places.json';
import muslimRule from '@/data/muslim_rule.json';
import historicalCapitals from '@/data/historical_capitals.json';
import documents from '@/data/documents.json';
import events from '@/data/events.json';
import figures from '@/data/figures.json';
import images from '@/data/images.json';
import polities from '@/data/polities.json';
import sacredSequence from '@/data/sacred_sequence.json';
import sources from '@/data/sources.json';
import stats from '@/data/stats.json';
import stories from '@/data/stories.json';
import deepTimeStages from '@/data/deep_time_stages.json';
import deepTimeEffects from '@/data/deep_time_effects.json';
import earlyCultures from '@/data/early_cultures.json';
import civilizationsOverview from '@/data/civilizations_overview.json';
import scriptureCards from '@/data/scripture_cards.json';
import { DEEP_TIME_SCENES } from '@/lib/flags';
import { stageAnchor } from '@/lib/deepTime/stages';
import { toTimePoint, type StoryStepView, type StoryText, type StoryView } from '@/lib/story/types';
import { PRESENT_YEAR, type TimePoint } from '@/lib/time/types';
import type { ChronicleBundle } from '@/lib/chronicle/select';
import type { FocusMode } from '@/lib/url/state';
import {
  tables,
  timeValueYearsAgo,
  type AtlasEvent,
  type Dataset,
  type Figure,
  type Stat,
  type TableName,
  type TimeValue,
} from './schema';
import type {
  CountryAt,
  DataSource,
  DeepTimeStagesView,
  EventFilters,
  FigureFilters,
  PolityAt,
  SacredStep,
  TimeWindow,
  WorldAt,
} from './source';

/** Parse every table (throws on invalid data, so a bad file fails the build). */
export function parseDataset(raw: Record<TableName, unknown>): Dataset {
  const out = {} as Record<TableName, unknown>;
  for (const name of Object.keys(tables) as TableName[]) out[name] = tables[name].parse(raw[name]);
  return out as unknown as Dataset;
}

/** Years before 2026 (astronomical count, so there is no year-0 gap). */
const yearsAgo = (t: TimePoint) =>
  t.kind === 'ago' ? t.yearsAgo : PRESENT_YEAR - (t.year < 0 ? t.year + 1 : t.year);

/** Central extent of a `when`, as [older, younger] in years ago. */
export function whenExtent(w: AtlasEvent['when']): [number, number] {
  return w.kind === 'point'
    ? [timeValueYearsAgo(w.at), timeValueYearsAgo(w.at)]
    : [timeValueYearsAgo(w.start), timeValueYearsAgo(w.end)];
}

/**
 * When a birth year is unknown, a figure counts as living for at most this many years before
 * their death. A query window only: it never produces a displayed date.
 */
const UNKNOWN_BIRTH_WINDOW = 100;

function matchesFocus(tags: readonly string[], focus: FocusMode | undefined) {
  if (!focus || focus === 'all') return true;
  return tags.includes(focus === 'islam' ? 'islam' : 'prophets');
}

export interface StaticJsonSourceOptions {
  /**
   * Publishing mode: religious and sensitive (contested) records are shown only once approved
   * (and sacred-lane entries only with a reviewer). Rejected records are never shown.
   */
  publishedOnly: boolean;
  /**
   * HIDE_AGENT_RECORDS=1: leave out every record the Historian agents published
   * (`agent_verified`), at once, without touching the data. Pages are static, so it takes
   * effect on the next build (on Netlify: set the variable, then trigger a deploy).
   */
  hideAgentRecords?: boolean;
}

export class StaticJsonSource implements DataSource {
  private readonly d: Dataset;

  constructor(
    data: Dataset,
    private readonly opts: StaticJsonSourceOptions,
  ) {
    const visible = <T extends { review_status: string; religious?: boolean; sensitive?: boolean }>(
      r: T,
    ) =>
      r.review_status !== 'rejected' &&
      !(opts.hideAgentRecords && r.review_status === 'agent_verified') &&
      (!opts.publishedOnly || !(r.religious || r.sensitive) || r.review_status === 'approved');
    this.d = {
      ...data,
      polities: data.polities.filter(visible),
      border_snapshots: data.border_snapshots.filter(visible),
      events: data.events.filter(visible),
      figures: data.figures.filter(visible),
      documents: data.documents.filter(visible),
      images: data.images.filter(visible),
      stats: data.stats.filter(visible),
      country_periods: data.country_periods.filter(visible),
      era_bands: data.era_bands.filter(visible),
      deep_time_stages: data.deep_time_stages.filter(visible),
      deep_time_effects: data.deep_time_effects.filter(visible),
      early_cultures: data.early_cultures.filter(visible),
      civilizations_overview: data.civilizations_overview.filter(visible),
      scripture_cards: data.scripture_cards.filter(
        (s) => visible(s) && (!opts.publishedOnly || s.reviewed_by !== null),
      ),
      sacred_sequence: data.sacred_sequence.filter(
        (s) => visible(s) && (!opts.publishedOnly || s.reviewed_by !== null),
      ),
    };
  }

  private snapshotsAt(year: number) {
    return this.d.border_snapshots.filter((s) => s.valid.start <= year && year <= s.valid.end);
  }

  private polityAt(year: number, polityId: string): PolityAt | null {
    const polity = this.d.polities.find((p) => p.id === polityId);
    const snapshot = this.snapshotsAt(year).find((s) => s.polity_id === polityId);
    if (!polity || !snapshot) return null;
    const area =
      this.d.stats.find((s) => s.metric === 'area' && s.id === `area-${snapshot.id}`) ?? null;
    return { polity, snapshot, area };
  }

  async getWorldAt(t: TimePoint): Promise<WorldAt> {
    if (t.kind !== 'year') return { t, polities: [] };
    const ids = [...new Set(this.snapshotsAt(t.year).map((s) => s.polity_id))];
    const polities = ids
      .map((id) => this.polityAt(t.year, id))
      .filter((p): p is PolityAt => p !== null);
    polities.sort((a, b) => (b.area?.value ?? 0) - (a.area?.value ?? 0));
    return { t, polities };
  }

  async getCountryAt(iso: string, t: TimePoint): Promise<CountryAt> {
    const none: CountryAt = { iso, t, period: null, candidates: [], polity: null, snapshot: null };
    if (t.kind !== 'year') return none;
    const candidates = this.d.country_periods.filter(
      (c) => c.iso === iso && c.valid.start <= t.year && t.year <= c.valid.end,
    );
    if (!candidates.length) return none;
    const scored = candidates.map((c) => ({
      c,
      at: c.polity_id ? this.polityAt(t.year, c.polity_id) : null,
    }));
    // Same rule as lib/country/logic.ts rulingPeriods: largest share of the country now,
    // then the smaller territory, then the later start.
    scored.sort(
      (a, b) =>
        shareAt({ coverage: b.c.coverage }, t.year) - shareAt({ coverage: a.c.coverage }, t.year) ||
        (a.at?.area?.value ?? Infinity) - (b.at?.area?.value ?? Infinity) ||
        b.c.valid.start - a.c.valid.start,
    );
    const best = scored[0]!;
    return {
      iso,
      t,
      period: best.c,
      candidates,
      polity: best.at?.polity ?? this.d.polities.find((p) => p.id === best.c.polity_id) ?? null,
      snapshot: best.at?.snapshot ?? null,
    };
  }

  async getCountryPeriods(iso: string) {
    return this.d.country_periods
      .filter((c) => c.iso === iso)
      .sort((a, b) => a.valid.start - b.valid.start || a.valid.end - b.valid.end);
  }

  async getEventsInWindow(t: TimePoint, window: TimeWindow, filters: EventFilters = {}) {
    const now = yearsAgo(t);
    const older = now + window.before;
    const younger = now - window.after;
    const out = this.d.events.filter((e) => {
      const [start, end] = whenExtent(e.when);
      if (start < younger || end > older) return false;
      if (filters.categories && !filters.categories.includes(e.category)) return false;
      if (filters.minImportance && e.importance < filters.minImportance) return false;
      return matchesFocus(e.tags, filters.focus);
    });
    out.sort(
      (a, b) => b.importance - a.importance || whenExtent(b.when)[0] - whenExtent(a.when)[0],
    );
    return filters.limit ? out.slice(0, filters.limit) : out;
  }

  async getFiguresAt(t: TimePoint, filters: FigureFilters = {}): Promise<Figure[]> {
    const now = yearsAgo(t);
    return this.d.figures.filter((f) => {
      if (!f.died && !f.born) return false; // undated (e.g. prophets of the sacred lane)
      const end = f.died ? timeValueYearsAgo(f.died, 'latest') : 0;
      const start = f.born ? timeValueYearsAgo(f.born, 'earliest') : end + UNKNOWN_BIRTH_WINDOW;
      if (now > start || now < end) return false;
      if (filters.kinds && !filters.kinds.includes(f.kind)) return false;
      if (filters.polityIds && !f.polity_ids.some((p) => filters.polityIds!.includes(p)))
        return false;
      return matchesFocus(f.tags, filters.focus);
    });
  }

  async getSacredSequence(): Promise<SacredStep[]> {
    return [...this.d.sacred_sequence]
      .sort((a, b) => a.order - b.order)
      .map((s) => ({ ...s, figure: this.d.figures.find((f) => f.id === s.figure_id) ?? null }));
  }

  async getMuslimRule() {
    const known = new Set(this.d.polities.map((p) => p.id));
    return this.d.muslim_rule.filter(
      (m) => m.review_status !== 'rejected' && known.has(m.polity_id),
    );
  }

  async getFocusPlaces(focus: 'islam') {
    return this.d.focus_places
      .filter((p) => p.focus === focus && p.review_status !== 'rejected')
      .map((p) =>
        p.note?.religious && this.opts.publishedOnly && p.review_status !== 'approved'
          ? { ...p, note: null }
          : p,
      );
  }

  async getEraBands(focus: 'islam') {
    return this.d.era_bands
      .filter((b) => b.focus === focus)
      .sort((a, b) => a.valid.start - b.valid.start || b.valid.end - a.valid.end);
  }

  async getEarlyCultures() {
    return [...this.d.early_cultures].sort(
      (a, b) => a.valid.start - b.valid.start || b.valid.end - a.valid.end,
    );
  }

  async getCivilizationsOverview() {
    return [...this.d.civilizations_overview];
  }

  async getDeepTimeEvents() {
    return this.d.events
      .filter((e) => e.tags.includes('deep-time'))
      .sort((a, b) => whenExtent(b.when)[0] - whenExtent(a.when)[0]);
  }

  async getSources(ids: readonly string[]) {
    return ids.map((id) => this.d.sources.find((s) => s.id === id)).filter((s) => s !== undefined);
  }

  async getImage(id: string) {
    return this.d.images.find((i) => i.id === id) ?? null;
  }

  async getDocuments(filters: { focus?: FocusMode } = {}) {
    return this.d.documents.filter((d) => matchesFocus(d.tags, filters.focus));
  }
  async getPolities() {
    return this.d.polities;
  }

  async getStats(filter: { metric: Stat['metric']; scope?: Stat['scope']['kind'] }) {
    return this.d.stats.filter(
      (s) => s.metric === filter.metric && (!filter.scope || s.scope.kind === filter.scope),
    );
  }

  async getRulers() {
    return this.d.figures.filter((f) => f.reigns.length > 0);
  }

  async getDeepTimeStages(): Promise<DeepTimeStagesView> {
    const stages = this.d.deep_time_stages;
    const effects = this.d.deep_time_effects;
    const cards = this.d.scripture_cards;
    const ids = new Set([...stages, ...effects, ...cards].flatMap((s) => s.source_ids));
    // The globe's datasets, credited whenever it shows.
    for (const id of ['merdith-2021', 'spratt-2016', 'etopo1']) ids.add(id);
    return { stages, effects, cards, sources: await this.getSources([...ids]) };
  }

  async getStories(): Promise<StoryView[]> {
    const out: StoryView[] = [];
    for (const st of this.d.stories ?? []) {
      if (st.review_status === 'rejected') continue;
      const steps: StoryStepView[] = [];
      for (const s of st.steps) {
        let title: StoryText | null = null;
        let summary: StoryText | null = null;
        let start: TimeValue | null = null;
        let place: StoryStepView['place'] = null;
        let certainty: StoryStepView['certainty'] = st.certainty;
        let sourceIds: string[] = st.source_ids;
        if (s.ref.table === 'events') {
          const e = this.d.events.find((x) => x.id === s.ref.id);
          if (!e) continue;
          title = e.title;
          summary = e.summary;
          start = e.when.kind === 'point' ? e.when.at : e.when.start;
          place = e.place ? { lon: e.place.lon, lat: e.place.lat } : null;
          certainty = e.certainty;
          sourceIds = e.source_ids;
        } else if (s.ref.table === 'deep_time_stages') {
          // Only with the deep-time scenes on (they are what the step shows).
          if (!DEEP_TIME_SCENES) continue;
          const stages = this.d.deep_time_stages;
          const d = stages.find((x) => x.id === s.ref.id);
          if (!d || !('ago' in d.start)) continue;
          title = d.title;
          summary = d.caption;
          const like = stages.map((x) => ({
            id: x.id,
            scene: x.scene,
            start: 'ago' in x.start ? x.start.ago : 0,
            moment: x.moment,
          }));
          start = {
            ago: stageAnchor(
              like,
              like.find((x) => x.id === d.id)!,
            ),
          };
          certainty = d.certainty;
          sourceIds = d.source_ids;
        } else if (s.ref.table === 'era_bands') {
          const b = this.d.era_bands.find((x) => x.id === s.ref.id);
          if (!b) continue;
          title = b.name;
          summary = b.note;
          start = { year: b.valid.start };
          certainty = b.certainty;
          sourceIds = b.source_ids;
        } else {
          const p = this.d.polities.find((x) => x.id === s.ref.id);
          if (!p) continue;
          title = p.name;
          certainty = p.certainty;
          sourceIds = p.source_ids;
        }
        const at = s.at ?? start;
        if (!at || !title) continue;
        steps.push({
          id: s.id,
          time: toTimePoint(at),
          title,
          summary,
          ref: s.ref,
          camera: s.camera,
          place,
          focus: s.focus,
          polityId: s.polity_id,
          certainty,
          sourceIds,
        });
      }
      if (steps.length < 2) continue;
      out.push({
        id: st.id,
        title: st.title,
        zone: steps[0]!.time.kind === 'ago' ? 'deep' : 'world',
        steps,
      });
    }
    return out;
  }

  /**
   * Events ranked per century (with a tier) load per century (getCenturyEvents) and in the
   * light lane index (getEventIndex), not in the Chronicle bundle, which every page fetches.
   */
  async getCenturyEvents(c: Century): Promise<CenturyEvents> {
    const events = this.d.events.filter((e) => {
      if (e.tier === null) return false;
      const span = calendarSpan(e.when);
      return span !== null && inCentury(c, span[0], span[1]);
    });
    const cited = new Set(
      events.flatMap((e) => [...e.source_ids, ...e.evidence.map((x) => x.source_id)]),
    );
    const sources = this.d.sources
      .filter((s) => cited.has(s.id))
      .map(({ id, title, authors, year, url, doi, license, tradition }) => ({
        id,
        title,
        authors,
        year,
        url,
        doi,
        license,
        tradition,
      }));
    return { century: c, events, sources };
  }

  async getEventIndex(): Promise<EventIndexEntry[]> {
    return this.d.events.flatMap((e) => {
      const span = e.tier === null ? null : calendarSpan(e.when);
      if (!span || e.tier === null) return [];
      return [
        {
          id: e.id,
          title: { en: e.title.en, ar: e.title.ar },
          start: span[0],
          end: span[1],
          tier: e.tier,
          topic: e.topic,
          regions: e.regions,
          type: e.type,
        },
      ];
    });
  }

  async getChronicle(): Promise<ChronicleBundle> {
    const { figures, documents, images } = this.d;
    const events = this.d.events.filter((e) => e.tier === null);
    const polityById = new Map(this.d.polities.map((p) => [p.id, p]));
    const civilizations = this.d.civilizations_overview.map((c) => ({
      id: c.id,
      continent: c.continent,
      name: { en: c.name.en, ar: c.name.ar },
      start: c.start,
      end: c.end,
      summary: { en: c.summary.en, ar: c.summary.ar },
      note: c.note ? { en: c.note.en, ar: c.note.ar } : null,
      certainty: c.certainty,
      review_status: c.review_status,
      source_ids: c.source_ids,
      evidence: c.evidence,
      polities: c.polity_ids
        .flatMap((id) => {
          const p = polityById.get(id);
          return p
            ? [
                {
                  id,
                  name: { en: p.name.en, ar: p.name.ar },
                  start: p.valid.start,
                  end: p.valid.end,
                },
              ]
            : [];
        })
        .sort((a, b) => a.start - b.start),
    }));
    const cited = new Set(
      [...events, ...figures, ...documents, ...images, ...civilizations].flatMap(
        (r) => r.source_ids,
      ),
    );
    const sources = this.d.sources
      .filter((s) => cited.has(s.id))
      .map(({ id, title, authors, year, url, doi, license }) => ({
        id,
        title,
        authors,
        year,
        url,
        doi,
        license,
      }));
    const sacred = this.d.sacred_sequence.flatMap((e) =>
      e.figure_id
        ? [
            {
              figure_id: e.figure_id,
              order: e.order,
              basis: e.basis,
              quran_refs: e.quran_refs,
              note: e.note ? { en: e.note.en, ar: e.note.ar } : null,
            },
          ]
        : [],
    );
    return { events, figures, documents, images, sources, sacred, civilizations };
  }
}

let cached: StaticJsonSource | null = null;

/**
 * The app's data source. Drafts of religious records are hidden unless ATLAS_SHOW_DRAFTS=1
 * (for reviewers working locally); nothing religious is published without approval.
 */
export function getDataSource(): DataSource {
  cached ??= new StaticJsonSource(
    parseDataset({
      sources,
      polities,
      border_snapshots: borderSnapshots,
      events,
      figures,
      documents,
      images,
      stats,
      country_periods: countryPeriods,
      historical_capitals: historicalCapitals,
      era_bands: eraBands,
      muslim_rule: muslimRule,
      focus_places: focusPlaces,
      sacred_sequence: sacredSequence,
      stories,
      deep_time_stages: deepTimeStages,
      deep_time_effects: deepTimeEffects,
      early_cultures: earlyCultures,
      civilizations_overview: civilizationsOverview,
      scripture_cards: scriptureCards,
    }),
    {
      publishedOnly: process.env.ATLAS_SHOW_DRAFTS !== '1',
      hideAgentRecords: process.env.HIDE_AGENT_RECORDS === '1',
    },
  );
  return cached;
}
