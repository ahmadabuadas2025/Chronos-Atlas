import { describe, expect, it } from 'vitest';
import {
  cameraFor,
  mercX,
  mercY,
  PHONE_MAX_PX,
  posterCrop,
  posterPixels,
  posterSvg,
  posterZoom,
  POSTER_MAX_PX,
  WORLD,
  WORLD_CAMERA,
} from './poster';
import { parsePosterKey, posterUrl } from './posterUrl';
import type { PolityFeature } from './geoCodec';
import type { MapMeta } from './meta';

const EGY = { bbox: [24.726, 21.995, 36.871, 31.655] as [number, number, number, number] };

describe('map picture', () => {
  it('the world view uses the live map camera', () => {
    expect(cameraFor(null, 800, 600)).toEqual(WORLD_CAMERA);
  });

  it('a country camera fits the bbox with 32 px padding, like MapLibre fitBounds', () => {
    const c = cameraFor(EGY, 1000, 700);
    const k = 2 ** c.zoom;
    const w = (mercX(EGY.bbox[2]) - mercX(EGY.bbox[0])) * k;
    const h = (mercY(EGY.bbox[1]) - mercY(EGY.bbox[3])) * k;
    expect(Math.max(w / (1000 - 64), h / (700 - 64))).toBeCloseTo(1, 6);
    expect(mercX(c.lon)).toBeCloseTo((mercX(EGY.bbox[0]) + mercX(EGY.bbox[2])) / 2, 6);
  });

  it('a country crop holds the box in any shape from 2.4:1 to 1:2, the world crop is the world', () => {
    expect(posterCrop(null)).toEqual({ x: 0, y: 0, w: WORLD, h: WORLD });
    const crop = posterCrop(EGY);
    for (const [bw, bh] of [
      [1920, 800],
      [1280, 640],
      [412, 600],
      [360, 720],
    ] as const) {
      const c = cameraFor(EGY, bw, bh);
      const k = 2 ** c.zoom;
      const [x, y] = [mercX(c.lon), mercY(c.lat)];
      expect(x - bw / 2 / k).toBeGreaterThanOrEqual(crop.x - 1e-9);
      expect(x + bw / 2 / k).toBeLessThanOrEqual(crop.x + crop.w + 1e-9);
      expect(y - bh / 2 / k).toBeGreaterThanOrEqual(crop.y - 1e-9);
      expect(y + bh / 2 / k).toBeLessThanOrEqual(crop.y + crop.h + 1e-9);
    }
  });

  it('the phone crop holds a phone map box (up to 600 x 480) in the world and country views', () => {
    const world = posterCrop(null, 'phone');
    const k = 2 ** WORLD_CAMERA.zoom;
    expect(world.w * k).toBeCloseTo(600, 6);
    expect(mercX(WORLD_CAMERA.lon) - world.x).toBeCloseTo(world.w / 2, 6);
    const crop = posterCrop(EGY, 'phone');
    for (const [bw, bh] of [
      [326, 446],
      [412, 446],
      [566, 446],
    ] as const) {
      const c = cameraFor(EGY, bw, bh);
      const kk = 2 ** c.zoom;
      expect(mercX(c.lon) - bw / 2 / kk).toBeGreaterThanOrEqual(crop.x - 1e-9);
      expect(mercX(c.lon) + bw / 2 / kk).toBeLessThanOrEqual(crop.x + crop.w + 1e-9);
      expect(mercY(c.lat) - bh / 2 / kk).toBeGreaterThanOrEqual(crop.y - 1e-9);
      expect(mercY(c.lat) + bh / 2 / kk).toBeLessThanOrEqual(crop.y + crop.h + 1e-9);
    }
    expect(Math.max(...posterPixels(world, 1.5, 2, PHONE_MAX_PX))).toBeLessThanOrEqual(
      PHONE_MAX_PX,
    );
  });

  it('pixel sizes follow the zoom and density, capped for memory', () => {
    expect(posterPixels(posterCrop(null), 1.5, 1)).toEqual([1448, 1448]);
    expect(posterPixels(posterCrop(null), 1.5, 2)).toEqual([2896, 2896]);
    const [w, h] = posterPixels(posterCrop(EGY), 7, 2);
    expect(Math.max(w, h)).toBeLessThanOrEqual(POSTER_MAX_PX);
    expect(posterZoom(1.4)).toBe(1.5);
  });

  it('draws polities in force with the live map style, in the crop', () => {
    const f = (p: string, s: number, e: number, c: 0 | 1 | 2): PolityFeature => ({
      type: 'Feature',
      id: p,
      properties: { id: p, p, s, e, c, a: 1, lx: null, ly: null },
      geometry: {
        type: 'MultiPolygon',
        coordinates: [
          [
            [
              [30, 30],
              [31, 30],
              [31, 31],
              [30, 30],
            ],
          ],
        ],
      },
    });
    const meta = { polities: { a: ['A', null, 'lapis', []] }, muslim: [] } as unknown as MapMeta;
    const svg = posterSvg({
      features: [f('a', 600, 700, 1), f('b', 800, 900, 0)],
      year: 632,
      meta,
      land: { type: 'FeatureCollection', features: [] },
      zoom: 2,
      paint: { kind: 'default' },
      crop: posterCrop(EGY),
    });
    expect(svg).toContain('fill="#2f5d8a" fill-opacity="0.7"'); // lapis at 70%
    expect(svg).toContain('stroke-dasharray'); // medium certainty: dashed
    expect(svg).not.toContain('url(#h)'); // the low-certainty polity is not in force
    expect(svg).toMatch(/viewBox="[\d.]+ [\d.]+ [\d.]+ [\d.]+"/);
  });

  it('URLs round-trip and bad keys are refused', () => {
    const url = posterUrl(-500, 'islam', null, 1.5, '2x');
    const key = parsePosterKey(url.split('/').slice(3));
    expect(key).toMatchObject({ year: -500, focus: 'islam', iso: null, zoom: 1.5, kind: '2x' });
    // Islamic paint only on the world view; Prophets focus paints like All.
    expect(posterUrl(632, 'islam', 'egy', 5, 'json')).toContain('/632/all/egy/5/json');
    expect(posterUrl(632, 'prophets', null, 1.5, '1x')).toContain('/all/world/');
    const parts = url.split('/').slice(3);
    for (const bad of [
      ['zz', ...parts.slice(1)],
      [parts[0], '0', ...parts.slice(2)],
      [...parts.slice(0, 4), '1.3', parts[5]],
      [...parts.slice(0, 5), 'svg'],
      [...parts.slice(0, 5), 'toString'],
      [...parts.slice(0, 3), 'EGY', ...parts.slice(4)],
    ])
      expect(parsePosterKey(bad as string[])).toBeNull();
  });
});
