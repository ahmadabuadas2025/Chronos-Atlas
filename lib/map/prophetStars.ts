import type { Figure, TraditionalPlace } from '@/lib/data/schema';
import type { FocusMode } from '@/lib/url/state';

/** A gold star on the map: one place linked to one prophet. */
export interface ProphetStar {
  key: string;
  figureId: string;
  place: TraditionalPlace;
}

/** The years a prophet's stars follow: the traditional range or the life; none if undated. */
export function prophetWindow(f: Figure): [number, number] | null {
  if (f.dating_range) return [f.dating_range.start, f.dating_range.end];
  const b = f.born && 'year' in f.born ? f.born.year : null;
  const d = f.died && 'year' in f.died ? f.died.year : null;
  if (b === null && d === null) return null;
  return [b ?? d!, d ?? b!];
}

/**
 * Stars shown now: in the Abrahamic prophets focus every prophet's places; otherwise only
 * those of prophets whose band (traditional range or life) contains the year. Order-only
 * prophets have no band, so their stars show in that focus only (a year would imply a date).
 */
export function prophetStarsAt(
  figures: readonly Figure[],
  year: number | null,
  focus: FocusMode,
): ProphetStar[] {
  const out: ProphetStar[] = [];
  for (const f of figures) {
    if (f.kind !== 'prophet' || !f.traditional_places.length) continue;
    if (focus !== 'prophets') {
      const w = prophetWindow(f);
      if (!w || year === null || year < w[0] || year > w[1]) continue;
    }
    for (const place of f.traditional_places)
      out.push({ key: `${f.id}/${place.id}`, figureId: f.id, place });
  }
  return out;
}
