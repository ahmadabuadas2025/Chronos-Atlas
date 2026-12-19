import { DISABLED_SOURCES } from '@/lib/flags';

interface WithRegion {
  region?: { id: string; bbox: [number, number, number, number]; source_id: string } | null;
}

/**
 * The region outline an event place may use: none when its dataset is switched off by a
 * flag (al-Ṯurayyā provinces when ENABLE_ALTHURAYYA is off); the place is then a point.
 */
export function visibleRegion<P extends WithRegion>(
  place: P | null | undefined,
): NonNullable<P['region']> | null {
  const r = place?.region;
  return r && !DISABLED_SOURCES.has(r.source_id) ? (r as NonNullable<P['region']>) : null;
}
