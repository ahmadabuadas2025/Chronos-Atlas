/**
 * Deep-time events → what the timeline draws: era bands (geologic-era spans) and markers
 * (points or spans, each bound with an optional uncertainty range). Server-side; the result
 * is small, plain data for the client Timeline.
 */
import type { ColorToken } from '@/lib/design/tokens';
import type { Certainty } from '@/lib/design/labels';
import type { LocalizedText } from '@/lib/i18n/text';
import { timeValueYearsAgo, type AtlasEvent, type Source, type TimeValue } from './schema';

/** A moment in years ago, with its published range when there is one. */
export interface LaneBound {
  value: number;
  /** Older end of the range (years ago), or null. */
  earliest: number | null;
  /** Younger end of the range (years ago), or null. */
  latest: number | null;
}

export interface TimelineMarker {
  id: string;
  label: LocalizedText;
  certainty: Certainty;
  sources: { title: string; url: string; accessed: number }[];
  start: LaneBound;
  /** Null for a point event; a span is drawn as a band from start to end. */
  end: LaneBound | null;
}

export interface TimelineEra {
  id: string;
  /** Older bound, years ago. */
  from: number;
  /** Younger bound, years ago. */
  to: number;
  label: LocalizedText;
  color: ColorToken;
}

function bound(v: TimeValue): LaneBound {
  const value = timeValueYearsAgo(v);
  const hasRange = v.earliest !== undefined || v.latest !== undefined;
  return {
    value,
    earliest: hasRange ? timeValueYearsAgo(v, 'earliest') : null,
    latest: hasRange ? timeValueYearsAgo(v, 'latest') : null,
  };
}

const text = (l: { en: string; ar: string }): LocalizedText => ({ en: l.en, ar: l.ar });

export function deepTimeLane(
  events: AtlasEvent[],
  sources: Source[],
): { eras: TimelineEra[]; markers: TimelineMarker[] } {
  const sourceById = new Map(sources.map((s) => [s.id, s]));
  const eras: TimelineEra[] = [];
  const markers: TimelineMarker[] = [];
  for (const e of events) {
    if (e.category === 'geologic-era') {
      if (e.when.kind !== 'span') continue;
      eras.push({
        id: e.id,
        from: timeValueYearsAgo(e.when.start),
        to: timeValueYearsAgo(e.when.end),
        label: text(e.title),
        color: e.color ?? 'bronze',
      });
      continue;
    }
    markers.push({
      id: e.id,
      label: text(e.title),
      certainty: e.certainty,
      sources: e.source_ids
        .map((id) => sourceById.get(id))
        .filter((s) => s !== undefined)
        .map((s) => ({
          title: s.title,
          url: s.url ?? `https://doi.org/${s.doi}`,
          accessed: s.accessed,
        })),
      start: bound(e.when.kind === 'point' ? e.when.at : e.when.start),
      end: e.when.kind === 'span' ? bound(e.when.end) : null,
    });
  }
  eras.sort((a, b) => b.from - a.from);
  markers.sort((a, b) => b.start.value - a.start.value);
  return { eras, markers };
}
