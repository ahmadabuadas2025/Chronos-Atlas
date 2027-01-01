/**
 * The data access contract. Pages and components talk to a `DataSource`, never to files:
 * `StaticJsonSource` reads /data today; a Postgres + PostGIS + pgvector source can replace
 * it later with the same queries. Every method is async for that reason.
 */
import type { ChronicleBundle } from '@/lib/chronicle/select';
import type { Century } from '@/lib/events/century';
import type { CenturyEvents, EventIndexEntry } from '@/lib/events/types';
import type { StoryView } from '@/lib/story/types';
import type { FocusMode as Focus } from '@/lib/url/state';
import type { TimePoint } from '@/lib/time/types';
import type {
  DeepTimeStage,
  DeepTimeEffect,
  ScriptureCard,
  EarlyCulture,
  CivilizationOverview,
  EraBand,
  FocusPlace,
  MuslimRule,
  AtlasDocument,
  AtlasEvent,
  AtlasImage,
  BorderSnapshot,
  CountryPeriod,
  Figure,
  Polity,
  SacredEntry,
  Source,
  Stat,
} from './schema';

/** One polity drawn at a moment: its record, the border snapshot in force, its area if known. */
export interface PolityAt {
  polity: Polity;
  snapshot: BorderSnapshot;
  area: Stat | null;
}

export interface WorldAt {
  t: TimePoint;
  polities: PolityAt[];
}

export interface CountryAt {
  iso: string;
  t: TimePoint;
  /** The period in force (the smallest-area one when Cliopatria rows overlap), or null: [NO DATA]. */
  period: CountryPeriod | null;
  /** Every period covering t (overlaps happen at transitions). */
  candidates: CountryPeriod[];
  polity: Polity | null;
  snapshot: BorderSnapshot | null;
}

/** Years before and after t. For deep time the caller scales it to the zoom. */
export interface TimeWindow {
  before: number;
  after: number;
}

export interface EventFilters {
  focus?: Focus;
  categories?: AtlasEvent['category'][];
  minImportance?: number;
  /** Most important first, then oldest first; cut to this many. */
  limit?: number;
}

export interface FigureFilters {
  focus?: Focus;
  kinds?: Figure['kind'][];
  polityIds?: string[];
}

export interface SacredStep extends SacredEntry {
  figure: Figure | null;
}

export interface DataSource {
  getWorldAt(t: TimePoint): Promise<WorldAt>;
  getCountryAt(iso: string, t: TimePoint): Promise<CountryAt>;
  /** A modern country's ruling periods, in time order. */
  getCountryPeriods(iso: string): Promise<CountryPeriod[]>;
  getEventsInWindow(
    t: TimePoint,
    window: TimeWindow,
    filters?: EventFilters,
  ): Promise<AtlasEvent[]>;
  getFiguresAt(t: TimePoint, filters?: FigureFilters): Promise<Figure[]>;
  getSacredSequence(): Promise<SacredStep[]>;
  /** Deep-time eras and markers for the timeline (events in deep-time categories). */
  getDeepTimeEvents(): Promise<AtlasEvent[]>;
  /** Polities marked as Muslim-ruled (Islamic focus on the map). */
  getMuslimRule(): Promise<MuslimRule[]>;
  /** Places marked on the map in a focus mode. */
  getFocusPlaces(focus: 'islam'): Promise<FocusPlace[]>;
  /** Era bands of a focus mode (the timeline's era lane in that focus), oldest first. */
  getEraBands(focus: 'islam'): Promise<EraBand[]>;
  /** Earliest civilizations: cultures, states and settlements, oldest first. */
  getEarlyCultures(): Promise<EarlyCulture[]>;
  /** The civilizations overview: main sequence per continent (lib/data/schema.ts). */
  getCivilizationsOverview(): Promise<CivilizationOverview[]>;
  getSources(ids: readonly string[]): Promise<Source[]>;
  getImage(id: string): Promise<AtlasImage | null>;
  getDocuments(filters?: { focus?: Focus }): Promise<AtlasDocument[]>;
  getPolities(): Promise<Polity[]>;
  getStats(filter: { metric: Stat['metric']; scope?: Stat['scope']['kind'] }): Promise<Stat[]>;
  /** Figures with at least one reign (for "ruler at t"). */
  getRulers(): Promise<Figure[]>;
  /** Every published event, figure, document and image, plus the sources they cite. */
  getChronicle(): Promise<ChronicleBundle>;
  /** The ranked events of one century, with the sources they cite. */
  getCenturyEvents(c: Century): Promise<CenturyEvents>;
  /** Every ranked event, light (id, title, years, tier, topic, regions): the Events lane. */
  getEventIndex(): Promise<EventIndexEntry[]>;
  /** Stories, each step resolved to its record; steps whose record is hidden are left out. */
  getStories(): Promise<StoryView[]>;
  /** The deep-time scenes' stages (oldest first) and the sources they cite. */
  getDeepTimeStages(): Promise<DeepTimeStagesView>;
}

export interface DeepTimeStagesView {
  stages: DeepTimeStage[];
  /** What the globe shows besides the continents (scene C). */
  effects: DeepTimeEffect[];
  /** "In sacred texts" cards (religious: only once approved, unless drafts are shown). */
  cards: ScriptureCard[];
  sources: Source[];
}

/** Simplified border files, coarse to fine; feature ids match `BorderSnapshot.feature_id`. */
export const BORDER_LODS = [
  '/data/geo/borders-lod0.geojson',
  '/data/geo/borders-lod1.geojson',
  '/data/geo/borders-lod2.geojson',
] as const;
