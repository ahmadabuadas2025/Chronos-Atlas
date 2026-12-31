/**
 * What the Chronicle sidebar shows for a moment: events in a window around it, the people
 * alive (or reigning) then, documents of the window or by those people, and images of any of
 * these. Pure and client-safe (type imports only), so playback never waits on the server.
 */
import type {
  AtlasDocument,
  AtlasEvent,
  AtlasImage,
  Figure,
  Source,
  TimeValue,
  When,
} from '@/lib/data/schema';
import type { Certainty } from '@/lib/design/labels';
import { neverPictured } from '@/lib/figures/imagePolicy';
import { stepAt } from '@/lib/time/scale';
import { PRESENT_YEAR, type TimePoint } from '@/lib/time/types';
import type { FocusMode } from '@/lib/url/state';

export type SourceRef = Pick<
  Source,
  'id' | 'title' | 'authors' | 'year' | 'url' | 'doi' | 'license'
>;

/** Everything the Chronicle can show, published records only (built at build time). */
export interface ChronicleBundle {
  events: AtlasEvent[];
  figures: Figure[];
  documents: AtlasDocument[];
  images: AtlasImage[];
  sources: SourceRef[];
  /** Published sacred-sequence entries (Ibn Kathīr's order and Qur'an references). */
  sacred?: SacredRef[];
  /** The civilizations overview, with its linked polities resolved (oldest first). */
  civilizations?: CivilizationRef[];
}

/** A civilizations-overview record as the Chronicle shows it. */
export interface CivilizationRef {
  id: string;
  continent: string;
  name: { en: string; ar: string | null };
  start: { year: number; latest?: number } | { ago: number };
  end: { year: number; earliest?: number } | null;
  summary: { en: string; ar: string | null };
  note: { en: string; ar: string | null } | null;
  certainty: Certainty;
  review_status: string;
  source_ids: string[];
  evidence: { source_id: string; locator: string | null; quote: string }[];
  /** Linked Cliopatria polities, by start. */
  polities: { id: string; name: { en: string; ar: string | null }; start: number; end: number }[];
}

/** A sacred-sequence entry as the Prophets lane and profiles need it. */
export interface SacredRef {
  figure_id: string;
  order: number;
  basis: 'quran' | 'tradition';
  quran_refs: string[];
  /** The sacred entry's note (Dhul-Kifl's debated prophethood; Nūḥ: ten qurūn after Ādam). */
  note?: { en: string; ar: string } | null;
}

export interface ChronicleSelection {
  /** Most important first, then oldest first. */
  events: AtlasEvent[];
  /** Reigning rulers first, then by birth. */
  figures: Figure[];
  documents: AtlasDocument[];
  images: AtlasImage[];
  /** The window used, in years ago: [older, younger]. */
  window: [number, number];
}

/** Years before 2026 for a moment (astronomical count: no year-0 gap). */
export const yearsAgoOf = (t: TimePoint) =>
  t.kind === 'ago' ? t.yearsAgo : PRESENT_YEAR - (t.year < 0 ? t.year + 1 : t.year);

/** Years before 2026 for a stored time value (same rule as lib/data/schema). */
export function valueYearsAgo(v: TimeValue, bound: 'value' | 'earliest' | 'latest' = 'value') {
  if ('ago' in v) return bound === 'value' ? v.ago : (v[bound] ?? v.ago);
  const y = bound === 'value' ? v.year : (v[bound] ?? v.year);
  return PRESENT_YEAR - (y < 0 ? y + 1 : y);
}

/** [older, younger] in years ago for an event's or document's `when`. */
export function whenRange(w: When): [number, number] {
  return w.kind === 'point'
    ? [valueYearsAgo(w.at), valueYearsAgo(w.at)]
    : [valueYearsAgo(w.start), valueYearsAgo(w.end)];
}

/**
 * Half-width of the Chronicle's window, scaled to the timeline's step there: ten steps of
 * recorded history (±10 years in the modern era, ±100 in the classical, ±500 in the
 * Neolithic), and ±10% in deep time.
 */
export function windowHalf(t: TimePoint): number {
  if (t.kind === 'ago') return Math.max(10, Math.round(t.yearsAgo * 0.1));
  return Math.max(10, stepAt(t) * 10);
}

/** When a birth year is unknown, count a person as living at most this long before death. */
const UNKNOWN_BIRTH_WINDOW = 100;

/** Prophets focus filters by tag; the Islamic focus keeps everything, Islamic history first. */
function matchesFocus(tags: readonly string[], focus: FocusMode | undefined) {
  return focus !== 'prophets' || tags.includes('prophets');
}
const rank = (tags: readonly string[], focus: FocusMode | undefined) =>
  focus === 'islam' && tags.includes('islam') ? 1 : 0;

/** [older, younger] years ago of a figure's life; null when undated. */
export function lifeRange(f: Figure): [number, number] | null {
  if (!f.died && !f.born) return null;
  const end = f.died ? valueYearsAgo(f.died, 'latest') : 0;
  const start = f.born ? valueYearsAgo(f.born, 'earliest') : end + UNKNOWN_BIRTH_WINDOW;
  return [start, end];
}

export function reigningAt(f: Figure, t: TimePoint): boolean {
  if (t.kind !== 'year') return false;
  return f.reigns.some((r) => r.valid.start <= t.year && t.year <= r.valid.end);
}

export function selectChronicle(
  b: ChronicleBundle,
  t: TimePoint,
  opts: { focus?: FocusMode; polity?: string | null } = {},
): ChronicleSelection {
  const now = yearsAgoOf(t);
  const half = windowHalf(t);
  const older = now + half;
  const younger = Math.max(0, now - half);
  const overlaps = ([a, z]: [number, number]) => a >= younger && z <= older;

  const events = b.events
    .filter((e) => !e.tags.includes('deep-time') || t.kind === 'ago')
    .filter((e) => overlaps(whenRange(e.when)) && matchesFocus(e.tags, opts.focus))
    .sort(
      (a, z) =>
        rank(z.tags, opts.focus) - rank(a.tags, opts.focus) ||
        z.importance - a.importance ||
        whenRange(z.when)[0] - whenRange(a.when)[0],
    );

  const figures = b.figures
    .filter((f) => {
      const life = lifeRange(f);
      return life !== null && life[0] >= now && now >= life[1] && matchesFocus(f.tags, opts.focus);
    })
    .sort(
      (a, z) =>
        rank(z.tags, opts.focus) - rank(a.tags, opts.focus) ||
        Number(reigningAt(z, t)) - Number(reigningAt(a, t)) ||
        (lifeRange(z)?.[0] ?? 0) - (lifeRange(a)?.[0] ?? 0),
    );

  const figureIds = new Set(figures.map((f) => f.id));
  const documents = b.documents
    .filter(
      (d) =>
        matchesFocus(d.tags, opts.focus) &&
        ((d.when !== null && overlaps(whenRange(d.when))) ||
          (d.author_figure_id !== null && figureIds.has(d.author_figure_id))),
    )
    .sort((a, z) => rank(z.tags, opts.focus) - rank(a.tags, opts.focus));

  const pictured = new Map(b.figures.map((f) => [f.id, f]));
  const subjects = new Set([
    ...events.map((e) => `event:${e.id}`),
    ...figures.map((f) => `figure:${f.id}`),
    ...documents.map((d) => `document:${d.id}`),
    ...(opts.polity ? [`polity:${opts.polity}`] : []),
  ]);
  const images = b.images.filter((img) => {
    if (!subjects.has(`${img.subject.kind}:${img.subject.id}`)) return false;
    // Prophets and companions are never pictured, whatever the data says.
    if (img.subject.kind === 'figure') {
      const f = pictured.get(img.subject.id);
      if (!f || neverPictured(f)) return false;
    }
    return true;
  });

  return { events, figures, documents, images, window: [older, younger] };
}

/** A stable key for a selection: the sidebar re-renders only when this changes. */
export function selectionKey(s: ChronicleSelection): string {
  return [
    s.events.map((e) => e.id).join(','),
    s.figures.map((f) => f.id).join(','),
    s.documents.map((d) => d.id).join(','),
    s.images.map((i) => i.id).join(','),
  ].join('|');
}
