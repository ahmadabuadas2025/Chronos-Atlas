/// <reference lib="webworker" />
/**
 * Map worker: fetches and decodes border files (lib/map/geoCodec.ts) off the main thread and
 * hands MapLibre a GeoJSON Blob (MapLibre parses it in its own worker). The main thread only
 * receives each feature's small property record. Also prepares morph rings.
 */
import { decodeFile, type EncodedFile, type PolityFeature, type PolityProps } from './geoCodec';
import { align, canMorph, mainRing, planMorph, resample, type MorphPart } from './morph';

export type WorkerRequest =
  | { id: number; type: 'colors'; colors: Record<string, string> }
  | { id: number; type: 'load'; urls: string[] }
  | { id: number; type: 'prefetch'; urls: string[] }
  | {
      id: number;
      type: 'morph';
      /** [from, to, century of the morph's year]. */
      pairs: [string, string, number][];
      points: number;
      /** Where the build-time plans live: `${planBase}/<century>.json`. */
      planBase: string;
    };

export type WorkerResponse =
  | { id: number; type: 'loaded'; props: PolityProps[]; blob: Blob }
  | { id: number; type: 'morph'; rings: [string, string, MorphPart[]][] }
  | { id: number; type: 'done' }
  | { id: number; type: 'error'; message: string };

const scope = self as unknown as DedicatedWorkerGlobalScope;
const MAX_FILES = 240;
const files = new Map<string, Promise<PolityFeature[]>>();
/** Features of the recent loads, by snapshot id (for morphing). */
const recent = new Map<string, PolityFeature>();
let colors: Record<string, string> = {};

function file(url: string): Promise<PolityFeature[]> {
  const hit = files.get(url);
  if (hit) {
    files.delete(url);
    files.set(url, hit);
    return hit;
  }
  const p = fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return r.json() as Promise<EncodedFile>;
    })
    .then(decodeFile);
  p.catch(() => files.delete(url));
  files.set(url, p);
  while (files.size > MAX_FILES) files.delete(files.keys().next().value!);
  return p;
}

const flat = (ring: number[][]) => Float64Array.from(ring.flat());

/** Build-time morph plans (scripts/data/morph-match.mjs), by URL; a missing file = none. */
const plans = new Map<string, Promise<Record<string, number[]>>>();
function plansAt(url: string): Promise<Record<string, number[]>> {
  let p = plans.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => (r.ok ? (r.json() as Promise<Record<string, number[]>>) : {}))
      .catch(() => ({}));
    plans.set(url, p);
  }
  return p;
}

async function handle(req: WorkerRequest): Promise<void> {
  if (req.type === 'colors') {
    colors = req.colors;
    scope.postMessage({ id: req.id, type: 'done' } satisfies WorkerResponse);
  } else if (req.type === 'prefetch') {
    await Promise.allSettled(req.urls.map(file));
    scope.postMessage({ id: req.id, type: 'done' } satisfies WorkerResponse);
  } else if (req.type === 'load') {
    const seen = new Set<string>();
    const feats: PolityFeature[] = [];
    for (const list of await Promise.all(req.urls.map(file)))
      for (const f of list) {
        if (seen.has(f.id)) continue;
        seen.add(f.id);
        feats.push(f);
      }
    if (recent.size > 6000) recent.clear();
    for (const f of feats) recent.set(f.id, f);
    const fc = {
      type: 'FeatureCollection',
      features: feats.map((f) => ({
        ...f,
        properties: { ...f.properties, k: colors[f.properties.p] ?? '#4a3d28' },
      })),
    };
    const blob = new Blob([JSON.stringify(fc)], { type: 'application/json' });
    scope.postMessage({
      id: req.id,
      type: 'loaded',
      props: feats.map((f) => f.properties),
      blob,
    } satisfies WorkerResponse);
  } else if (req.type === 'morph') {
    const rings: [string, string, MorphPart[]][] = [];
    for (const [from, to, c] of req.pairs) {
      const a = recent.get(from)?.geometry.coordinates;
      const b = recent.get(to)?.geometry.coordinates;
      if (!a || !b) continue;
      const plan = (await plansAt(`${req.planBase}/${c}.json`))[`${from}|${to}`];
      const parts = plan ? planMorph(a, b, plan, req.points) : null;
      if (parts) rings.push([from, to, parts]);
      else if (canMorph(a, b)) {
        const ra = resample(mainRing(a)!, req.points);
        rings.push([from, to, [[flat(ra), flat(align(ra, resample(mainRing(b)!, req.points)))]]]);
      }
    }
    scope.postMessage(
      { id: req.id, type: 'morph', rings } satisfies WorkerResponse,
      rings.flatMap((r) => r[2].flatMap(([x, y]) => [x.buffer, y.buffer])),
    );
  }
}

scope.onmessage = (e: MessageEvent<WorkerRequest>) => {
  handle(e.data).catch((err: unknown) =>
    scope.postMessage({
      id: e.data.id,
      type: 'error',
      message: String(err),
    } satisfies WorkerResponse),
  );
};
