'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  cameraFor,
  COUNTRY_PADDING,
  MAX_ZOOM,
  MIN_ZOOM,
  mercX,
  mercY,
  PHONE_MAX_VW,
  posterCrop,
  posterZoom,
  WORLD,
  WORLD_CAMERA,
  type Crop,
} from '@/lib/map/poster';
import { posterUrl } from '@/lib/map/posterUrl';
import type { PosterView } from '@/lib/map/posterServer';

type Bbox = readonly [number, number, number, number];

/** Box assumed for the country pictures in the server HTML (wide: desktop; phone: 412 px). */
const SSR_BOX = [1280, 640] as const;
const SSR_PHONE_BOX = [380, 446] as const;
const PHONE_MEDIA = `(max-width: ${PHONE_MAX_VW}px)`;

/**
 * Placement of the picture as CSS, so the server HTML already shows it in place. `--s` is the
 * size of the whole Mercator world square on screen: fixed in the world view; in the country
 * view the camera's fit, from the map box's container units (`container-type: size`), the
 * same formula as cameraFor. The picture covers its crop of that square, around the camera:
 * the wide crop, or on phones (`.map-poster` sets `--k: 1` at the same breakpoint as the
 * <source>) the phone crop.
 */
function placementCss(
  country: { bbox: Bbox } | null,
  wide: Crop,
  phone: Crop,
): React.CSSProperties {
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
  // var(--s) times the wide value, or the phone value where --k is 1.
  const mix = (a: number, b: number) =>
    `var(--s) * (${f(a)} * (1 - var(--k)) + ${f(b)} * var(--k))`;
  return {
    ['--s' as string]: size,
    width: `calc(${mix(wide.w, phone.w)})`,
    height: `calc(${mix(wide.h, phone.h)})`,
    left: `calc(50% - ${mix(cx - wide.x, cx - phone.x)})`,
    top: `calc(50% - ${mix(cy - wide.y, cy - phone.y)})`,
  };
}

/**
 * The map as a picture (WebP from lib/map/poster.ts: a phone-size file on phones, 1x/2x
 * elsewhere) until MapLibre has drawn: same projection, camera, colours and line styles, so
 * the swap shows no jump. It also reports what it shows (`onView`: the polities drawn, for
 * the stat cards and the screen-reader summary).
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
  const wide = useMemo(() => posterCrop(country, 'wide'), [country]);
  const phone = useMemo(() => posterCrop(country, 'phone'), [country]);
  const style = useMemo(() => placementCss(country, wide, phone), [country, wide, phone]);
  const ssrZoom = (box: readonly [number, number]) =>
    posterZoom(country ? cameraFor(country, box[0], box[1]).zoom : WORLD_CAMERA.zoom);
  // [wide, phone] zooms: the server guesses the boxes; the page measures its own.
  const [zooms, setZooms] = useState<[number, number]>(() => [
    ssrZoom(SSR_BOX),
    ssrZoom(SSR_PHONE_BOX),
  ]);
  const iso = country?.iso ?? null;
  const sources = (y: number, [zw, zp]: [number, number]) => ({
    phone: posterUrl(y, focus, iso, zp, 'phone'),
    src: posterUrl(y, focus, iso, zw, '1x'),
    srcSet: `${posterUrl(y, focus, iso, zw, '1x')} 1x, ${posterUrl(y, focus, iso, zw, '2x')} 2x`,
    json: posterUrl(y, focus, iso, zw, 'json'),
  });
  // What is on screen; a new picture replaces it only once it has loaded (no blank frame).
  const [shown, setShown] = useState(year === null ? null : sources(year, zooms));

  // The country view's zoom depends on the box: draw for the measured one.
  useEffect(() => {
    if (!country) return;
    const box = ref.current?.closest('[data-testid="world-map"]');
    if (!box) return;
    const z = posterZoom(cameraFor(country, box.clientWidth, box.clientHeight).zoom);
    setZooms((prev) => (matchMedia(PHONE_MEDIA).matches ? [prev[0], z] : [z, prev[1]]));
  }, [country]);

  useEffect(() => {
    if (year === null || hidden) return;
    const next = sources(year, zooms);
    let live = true;
    const timer = setTimeout(() => {
      const img = new Image();
      img.onload = () => live && setShown(next);
      if (matchMedia(PHONE_MEDIA).matches) img.src = next.phone;
      else {
        img.srcset = next.srcSet;
        img.src = next.src;
      }
      void fetch(next.json)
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
  }, [year, zooms, focus, iso, hidden]);

  if (!shown) return null;
  const crop = (c: Crop) => `${c.x},${c.y},${c.w},${c.h}`;
  // A plain <img>: a picture our own route draws for this view (next/image would resize it).
  return (
    <picture>
      <source media={PHONE_MEDIA} srcSet={shown.phone} />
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
        data-crop={crop(wide)}
        data-crop-phone={crop(phone)}
        data-hidden={hidden ? 'true' : 'false'}
        className={`map-poster pointer-events-none absolute max-w-none select-none transition-opacity duration-300 motion-reduce:transition-none ${hidden ? 'opacity-0' : 'opacity-100'}`}
        style={style}
      />
    </picture>
  );
}
