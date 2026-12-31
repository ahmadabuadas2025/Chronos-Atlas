import { neverPictured } from '@/lib/figures/imagePolicy';
import type { AtlasDocument, AtlasEvent, AtlasImage, Figure } from '@/lib/data/schema';
import type { ChronicleBundle, CivilizationRef } from './select';

export interface CivilizationContents {
  /** People of its polities, oldest first (by birth, else death). */
  figures: Figure[];
  /** Events of its polities, oldest first. */
  events: AtlasEvent[];
  /** Documents written by those people. */
  documents: AtlasDocument[];
  /** Licensed pictures of any of them (never of prophets or companions). */
  images: AtlasImage[];
}

const yearOf = (v: { year?: number } | { ago?: number } | null | undefined) =>
  v && 'year' in v && typeof v.year === 'number' ? v.year : null;

/** What the Chronicle lists for a civilization: everything tied to its linked polities. */
export function civilizationContents(
  civ: CivilizationRef,
  b: ChronicleBundle,
): CivilizationContents {
  const polities = new Set(civ.polities.map((p) => p.id));
  const touches = (ids: readonly string[]) => ids.some((id) => polities.has(id));
  const figYear = (f: Figure) => yearOf(f.born) ?? yearOf(f.died) ?? Infinity;
  const figures = b.figures
    .filter((f) => touches(f.polity_ids))
    .sort((a, c) => figYear(a) - figYear(c) || a.id.localeCompare(c.id));
  const evYear = (e: AtlasEvent) =>
    yearOf(e.when.kind === 'point' ? e.when.at : e.when.start) ?? Infinity;
  const events = b.events
    .filter((e) => touches(e.polity_ids))
    .sort((a, c) => evYear(a) - evYear(c));
  const people = new Set(figures.map((f) => f.id));
  const documents = b.documents.filter(
    (d) => d.author_figure_id !== null && people.has(d.author_figure_id),
  );
  const byId = new Map(b.figures.map((f) => [f.id, f]));
  const subjects = new Set([
    ...figures.map((f) => `figure:${f.id}`),
    ...events.map((e) => `event:${e.id}`),
    ...documents.map((d) => `document:${d.id}`),
    ...[...polities].map((p) => `polity:${p}`),
  ]);
  const images = b.images.filter((img) => {
    if (!subjects.has(`${img.subject.kind}:${img.subject.id}`)) return false;
    if (img.subject.kind === 'figure') {
      const f = byId.get(img.subject.id);
      if (!f || neverPictured(f)) return false;
    }
    return true;
  });
  return { figures, events, documents, images };
}
