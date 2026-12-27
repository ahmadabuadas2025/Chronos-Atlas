'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  cameraFor,
  COUNTRY_PADDING,
  MAX_ZOOM,
  MIN_ZOOM,
  mercX,
  mercY,
  posterCrop,
  posterZoom,
  WORLD,
  WORLD_CAMERA,
  type Crop,
} from '@/lib/map/poster';
import { posterUrl } from '@/lib/map/posterUrl';
import type { PosterView } from '@/lib/map/posterServer';

type Bbox = readonly [number, number, number, number];

/** Zoom assumed for the country picture in the server HTML (a 1280 × 640 map box). */
const SSR_BOX = [1280, 640] as const;

/**
 * Placement of the picture as CSS, so the server HTML already shows it in place. `--s` is the
 * size of the whole Mercator world square on screen: fixed in the world view; in the country
 * view the camera's fit, from the map box's container units (`container-type: size`), the
 * same formula as cameraFor. The picture covers `crop` of that square, around the camera.
 */
function placementCss(country: { bbox: Bbox } | null, crop: Crop): React.CSSProperties {
  let size: string;
  let cx: number;
  let cy: number;
  if (!country) {
    size = `${WORLD * 2 ** WORLD_CAMERA.zoom}px`;
    cx = mercX(WORLD_CAMERA.lon);
    cy = mercY(WORLD_CAMERA.lat);
  } else {
    const [w, s, e, n] = country.bbox;
    const dx = mercX(e) - mercX(w);
    const dy = mercY(s) - mercY(n);
    const p = COUNTRY_PADDING * 2;
    size = `clamp(${WORLD * 2 ** MIN_ZOOM}px, min(calc((100cqw - ${p}px) * ${WORLD / dx}), calc((100cqh - ${p}px) * ${WORLD / dy})), ${WORLD * 2 ** MAX_ZOOM}px)`;
    cx = (mercX(w) + mercX(e)) / 2;
    cy = (mercY(n) + mercY(s)) / 2;
  }
  const f = (v: number) => Number((v / WORLD).toFixed(6));
  return {
    ['--s' as string]: size,
    width: `calc(var(--s) * ${f(crop.w)})`,
    height: `calc(var(--s) * ${f(crop.h)})`,
    left: `calc(50% - var(--s) * ${f(cx - crop.x)})`,
    top: `calc(50% - var(--s) * ${f(cy - crop.y)})`,
  };
}

/**
 * The map as a picture (WebP, 1x/2x, from lib/map/poster.ts) until MapLibre has drawn: same
 * projection, camera, colours and line styles, so the swap shows no jump. It also reports
 * what it shows (`onView`: the polities drawn, for the stat cards and the screen-reader
 * summary).
 */
export function MapPoster({
  year,
  focus,
  country,
  hidden,
  onView,
}: {
  year: number | null;
  focus: 'all' | 'islam' | 'prophets';
  country: { iso: string; bbox: Bbox } | null;
  /** The live map is ready: fade out. */
  hidden: boolean;
  onView: (v: PosterView) => void;
}) {
  const ref = useRef<HTMLImageElement>(null);
  const crop = useMemo(() => posterCrop(country), [country]);
  const style = useMemo(() => placementCss(country, crop), [country, crop]);
  const ssrZoom = posterZoom(
    country ? cameraFor(country, SSR_BOX[0], SSR_BOX[1]).zoom : WORLD_CAMERA.zoom,
  );
  const [zoom, setZoom] = useState(ssrZoom);
  const iso = country?.iso ?? null;
  const sources = (y: number, z: number) => ({
    src: posterUrl(y, focus, iso, z, '1x'),
    srcSet: `${posterUrl(y, focus, iso, z, '1x')} 1x, ${posterUrl(y, focus, iso, z, '2x')} 2x`,
  });
  // What is on screen; a new picture replaces it only once it has loaded (no blank frame).
  const [shown, setShown] = useState(year === null ? null : sources(year, ssrZoom));

  // The country view's zoom depends on the box: draw for the measured one.
  useEffect(() => {
    if (!country) return;
    const box = ref.current?.parentElement;
    if (!box) return;
    setZoom(posterZoom(cameraFor(country, box.clientWidth, box.clientHeight).zoom));
  }, [country]);

  useEffect(() => {
    if (year === null || hidden) return;
    const next = sources(year, zoom);
    let live = true;
    const timer = setTimeout(() => {
      const img = new Image();
      img.onload = () => live && setShown(next);
      img.srcset = next.srcSet;
      img.src = next.src;
      void fetch(posterUrl(year, focus, iso, zoom, 'json'))
        .then((r) => (r.ok ? (r.json() as Promise<PosterView>) : null))
        .then((v) => live && v && onView(v))
        .catch(() => undefined);
    }, 200); // a scrub settles first
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // sources() depends on focus and iso only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, zoom, focus, iso, hidden]);

  if (!shown) return null;
  // A plain <img>: a picture our own route draws for this view (next/image would resize it).
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      src={shown.src}
      srcSet={shown.srcSet}
      alt=""
      aria-hidden="true"
      decoding="async"
      fetchPriority="high"
      draggable={false}
      data-testid="map-poster"
      data-crop={`${crop.x},${crop.y},${crop.w},${crop.h}`}
      data-hidden={hidden ? 'true' : 'false'}
      className={`pointer-events-none absolute max-w-none select-none transition-opacity duration-300 motion-reduce:transition-none ${hidden ? 'opacity-0' : 'opacity-100'}`}
      style={style}
    />
  );
}
