import { DATA_VERSIONS } from '@/lib/data/cdn';

/**
 * URL of a map picture (app/api/poster/[...key]/route.ts):
 * /api/poster/<geo data version>/<year>/<focus>/<world | iso>/<zoom>/<1x.webp | 2x.webp | phone.webp | json>.
 * The data version makes every URL immutable (new borders, new URLs).
 */
export function posterUrl(
  year: number,
  focus: 'all' | 'islam' | 'prophets',
  iso: string | null,
  zoom: number,
  kind: PosterKind,
): string {
  // The picture's paint depends only on Islamic focus (Prophets focus paints like All).
  const f = focus === 'islam' && !iso ? 'islam' : 'all';
  const last = kind === 'json' ? 'json' : `${kind}.webp`;
  return `/api/poster/${DATA_VERSIONS.geo}/${year}/${f}/${iso ?? 'world'}/${zoom}/${last}`;
}

/** The picture for device pixel ratios 1 and 2, or what it shows (json). */
export type PosterKind = '1x' | '2x' | 'phone' | 'json';
export const POSTER_KINDS: readonly PosterKind[] = ['1x', '2x', 'phone', 'json'];

const FILES = { '1x.webp': '1x', '2x.webp': '2x', 'phone.webp': 'phone' } as const;

export interface PosterKey {
  version: string;
  year: number;
  focus: 'all' | 'islam';
  iso: string | null;
  zoom: number;
  kind: PosterKind;
}

export function parsePosterKey(parts: readonly string[]): PosterKey | null {
  if (parts.length !== 6) return null;
  const [version, y, focus, scope, z, kind] = parts as [
    string,
    string,
    string,
    string,
    string,
    string,
  ];
  const year = Number(y);
  const zoom = Number(z);
  if (!/^[0-9a-f]{8,32}$/.test(version)) return null;
  if (!Number.isInteger(year) || year === 0 || year < -5000 || year > 2026) return null;
  if (focus !== 'all' && focus !== 'islam') return null;
  if (!/^(world|[a-z]{3})$/.test(scope)) return null;
  if (!Number.isFinite(zoom) || zoom < 0 || zoom > 7 || zoom * 4 !== Math.round(zoom * 4))
    return null;
  const k =
    kind === 'json'
      ? 'json'
      : Object.hasOwn(FILES, kind)
        ? FILES[kind as keyof typeof FILES]
        : null;
  if (!k) return null;
  return { version, year, focus, iso: scope === 'world' ? null : scope, zoom, kind: k };
}
