'use client';

import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/routing';
import type { DeepTimeStagesView } from '@/lib/data/source';
import type { DeepTimeEffect, Source } from '@/lib/data/schema';
import { stageAnchor, stageAt, type StageLike } from '@/lib/deepTime/stages';
import {
  dimAt,
  effectActive,
  effectProgress,
  flatAt,
  seaLevelAt,
  snapshotPair,
  type EffectLike,
  type PaleoManifest,
} from '@/lib/deepTime/paleo';
import { useMotion } from '@/lib/motion/settings';
import { useAtlas, useAtlasStoreApi } from '@/lib/store/provider';
import { formatRange, formatTime } from '@/lib/time/format';
import { formatNumber } from '@/lib/i18n/text';
import { CertaintyBadge } from '@/components/ui/CertaintyBadge';
import { ChevronIcon } from '@/components/ui/icons';
import { QuranRefs } from '@/components/ui/QuranRefs';
import type { GlobeMarker, GlobeRoute } from './GlobeCanvas';
import { loadStages } from './stagesData';

/** The WebGL parts (three.js), each its own chunk. */
const CosmosCanvas = lazy(() => import('./CosmosCanvas'));
const EarthCanvas = lazy(() => import('./EarthCanvas'));
const GlobeCanvas = lazy(() => import('./GlobeCanvas'));

let paleoRequest: Promise<PaleoManifest> | null = null;
function loadPaleo(): Promise<PaleoManifest> {
  paleoRequest ??= fetch('/data/paleo/manifest.json').then((r) => {
    if (!r.ok) throw new Error(`paleo ${r.status}`);
    return r.json() as Promise<PaleoManifest>;
  });
  return paleoRequest;
}

/** Without WebGL (or if the scene fails), the captions still show. */
class CanvasBoundary extends Component<{ fallback: ReactNode; children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    return false;
  }
}

const ago = (yearsAgo: number) => ({ kind: 'ago' as const, yearsAgo });
const yearsOf = (v: object | null) => (v && 'ago' in v ? (v.ago as number) : 0);
const effectLike = (e: DeepTimeEffect): EffectLike => ({
  id: e.id,
  kind: e.kind,
  start: yearsOf(e.start),
  end: e.end ? yearsOf(e.end) : null,
});

/** Sources and quotes of one record. */
function SourceList({
  ids,
  evidence,
  sources,
}: {
  ids: string[];
  evidence: { source_id: string; locator: string | null; quote: string }[];
  sources: Map<string, Source>;
}) {
  return (
    <>
      {ids.map((id) => {
        const s = sources.get(id);
        return (
          <li key={id}>
            {s?.url ? (
              <a className="underline" href={s.url} target="_blank" rel="noreferrer">
                {s.title}
              </a>
            ) : (
              (s?.title ?? id)
            )}
            {s?.publisher ? <span className="text-(--fg-muted)"> · {s.publisher}</span> : null}
            {s?.license ? <span className="text-(--fg-muted)"> · {s.license.name}</span> : null}
            {evidence.some((e) => e.source_id === id) ? (
              <ul className="mt-1 space-y-1">
                {evidence
                  .filter((e) => e.source_id === id)
                  .map((e, k) => (
                    <li key={k} className="text-(--fg-muted)">
                      <q lang="en">{e.quote}</q>
                      {e.locator ? <span> ({e.locator})</span> : null}
                    </li>
                  ))}
              </ul>
            ) : null}
          </li>
        );
      })}
    </>
  );
}

/** The deep-time scene in the map panel (loaded by DeepTimeStageSwitch before 10,000 BCE). */
export default function DeepTimeStage({ sacred = false }: { sacred?: boolean }) {
  const t = useTranslations('deepScenes');
  const locale = useLocale() as Locale;
  const store = useAtlasStoreApi();
  const time = useAtlas((s) => s.time);
  const storyOpen = useAtlas((s) => s.story !== null);
  const prophetsFocus = useAtlas((s) => s.focus === 'prophets');
  const motion = useMotion();
  const [data, setData] = useState<DeepTimeStagesView | null>(null);
  const [paleo, setPaleo] = useState<PaleoManifest | null>(null);
  const [gl, setGl] = useState<boolean | null>(null);
  const [quality, setQuality] = useState(0);
  // The caption bar's height: the scenes fit their subject into the space above it.
  const [inset, setInset] = useState(0);
  const observer = useRef<ResizeObserver | null>(null);
  const captionBox = useCallback((el: HTMLElement | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!el) return;
    observer.current = new ResizeObserver(() => setInset(Math.round(el.offsetHeight + 12)));
    observer.current.observe(el);
  }, []);

  useEffect(() => {
    let alive = true;
    loadStages().then(
      (d) => alive && setData(d),
      () => alive && setData({ stages: [], effects: [], cards: [], sources: [] }),
    );
    setGl(webglAvailable());
    return () => {
      alive = false;
    };
  }, []);

  const stages = useMemo(() => data?.stages ?? [], [data]);
  const like: StageLike[] = useMemo(
    () =>
      stages.map((s) => ({
        id: s.id,
        scene: s.scene,
        start: yearsOf(s.start),
        moment: s.moment,
      })),
    [stages],
  );
  const yearsAgo = time.kind === 'ago' ? time.yearsAgo : 0;
  const at = like.length ? stageAt(like, yearsAgo) : null;
  const record = at ? stages[at.index]! : null;
  const scene = at?.stage.scene ?? null;
  const sources = useMemo(() => new Map((data?.sources ?? []).map((s) => [s.id, s])), [data]);

  useEffect(() => {
    if (scene !== 'changing-earth' || paleo) return;
    let alive = true;
    loadPaleo().then(
      (m) => alive && setPaleo(m),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [scene, paleo]);

  // Scene C: snapshots, sea level, effects in force, markers and routes.
  const effects = useMemo(() => data?.effects ?? [], [data]);
  const active = useMemo(
    () =>
      scene === 'changing-earth'
        ? effects.filter((e) => effectActive(effectLike(e), yearsAgo))
        : [],
    [effects, scene, yearsAgo],
  );
  const globe = scene === 'changing-earth';
  const pair = paleo && globe ? snapshotPair(paleo.model.times, yearsAgo) : null;
  const sea = paleo && globe ? seaLevelAt(paleo.sea_level.rows, yearsAgo) : null;
  const oxygenEffect = effects.find((e) => e.kind === 'oxygen');
  const oxygen = oxygenEffect ? effectProgress(effectLike(oxygenEffect), yearsAgo) : 1;
  const snow = active.some((e) => e.kind === 'snowball') ? 1 : 0;
  const dim = dimAt(active.map(effectLike), yearsAgo);
  const flat = flatAt(yearsAgo);

  // An impact flashes when it is reached (stamped once per arrival).
  const arrivals = useRef(new Map<string, number>());
  const lang = locale === 'ar' ? 'ar' : 'en';
  const markers: GlobeMarker[] = useMemo(() => {
    const out: GlobeMarker[] = [];
    const seen = new Set<string>();
    for (const e of active) {
      if (!e.place || (e.kind !== 'site' && e.kind !== 'impact')) continue;
      seen.add(e.id);
      if (!arrivals.current.has(e.id)) arrivals.current.set(e.id, performance.now());
      out.push({
        id: e.id,
        label: e.title[locale],
        at: e.place.then ?? e.place.today,
        kind: e.kind,
        since: e.kind === 'impact' ? arrivals.current.get(e.id) : undefined,
      });
    }
    for (const id of [...arrivals.current.keys()]) if (!seen.has(id)) arrivals.current.delete(id);
    return out;
  }, [active, locale]);
  const routes: GlobeRoute[] = useMemo(() => {
    const byId = new Map(effects.map((e) => [e.id, e]));
    return active
      .filter((e) => e.route)
      .flatMap((e) => {
        const a = byId.get(e.route!.from)?.place;
        const b = byId.get(e.route!.to)?.place;
        return a && b ? [{ id: e.id, from: a.today, to: b.today }] : [];
      });
  }, [active, effects]);

  const go = (k: number) => {
    const s = like[k];
    if (!s) return;
    store.getState().setPlaying(false);
    store.getState().setTime(ago(stageAnchor(like, s)));
  };

  const timeText = formatTime(time, locale);
  const start = record && 'ago' in record.start ? record.start : null;
  // A range too narrow to show at this precision (4.57 – 4.57 bn) is left out.
  const range =
    start &&
    start.earliest !== undefined &&
    start.latest !== undefined &&
    formatTime(ago(start.earliest), locale) !== formatTime(ago(start.latest), locale)
      ? formatRange(ago(start.earliest), ago(start.latest), locale)
      : null;
  const cards = sacred || prophetsFocus ? (data?.cards ?? []).filter((c) => c.scene === scene) : [];
  const fmtM = (m: number) =>
    `${m > 0 ? '+' : m < 0 ? '−' : ''}${formatNumber(Math.abs(Math.round(m)), locale)}`;
  const shown = active.filter((e) => e.kind !== 'route');

  let canvas: ReactNode = null;
  if (at && gl) {
    if (scene === 'cosmos')
      canvas = (
        <CosmosCanvas
          stage={at.stage.id}
          progress={at.progress}
          beforeStart={yearsAgo > at.stage.start}
          motion={motion}
          onLevel={setQuality}
        />
      );
    else if (scene === 'earth-forming')
      canvas = (
        <EarthCanvas
          stage={at.stage.id}
          progress={at.progress}
          motion={motion}
          inset={inset}
          onLevel={setQuality}
        />
      );
    else if (paleo)
      canvas = (
        <GlobeCanvas
          stage={at.stage.id}
          snapshot={pair ? { dir: paleo.model.dir, ...pair } : null}
          seaLevel={sea ? sea.m : null}
          oxygen={oxygen}
          snow={snow}
          dim={dim}
          flat={flat}
          markers={markers}
          routes={routes}
          motion={motion}
          inset={inset}
          onLevel={setQuality}
        />
      );
  }

  return (
    <div
      className="surface-obsidian absolute inset-0 z-10 overflow-hidden bg-obsidian"
      data-testid="deep-time-stage"
      data-stage={at?.stage.id ?? ''}
      data-scene={scene ?? ''}
      data-progress={at ? at.progress.toFixed(3) : ''}
      data-motion={motion ? 'on' : 'off'}
      data-quality={quality}
      data-snapshot={pair ? `${pair.older}-${pair.younger}` : ''}
      data-sea={sea ? sea.m : ''}
      data-flat={globe ? flat.toFixed(3) : ''}
      data-effects={active.map((e) => e.id).join(' ')}
    >
      {canvas ? (
        <CanvasBoundary fallback={null}>
          <Suspense fallback={null}>{canvas}</Suspense>
        </CanvasBoundary>
      ) : null}
      {gl === false ? (
        <p className="t-body-sm absolute inset-x-4 top-14 text-(--fg-muted)" data-testid="no-webgl">
          {t('noWebgl')}
        </p>
      ) : null}

      {at ? (
        <div className="absolute start-3 top-3 flex max-w-[60%] flex-col items-start gap-1">
          <p
            className="t-caption border border-(--line) bg-panel/85 px-3 py-1 text-(--fg)"
            data-testid="stage-label"
          >
            {t('stageLabel', { scene: t(`scenes.${at.stage.scene}`), time: timeText })}
          </p>
        </div>
      ) : null}

      {/* What the globe shows, for screen readers (the markers are drawn over the canvas). */}
      {markers.length ? (
        <ul className="sr-only" data-testid="globe-sites">
          {markers.map((m) => (
            <li key={m.id}>{m.label}</li>
          ))}
        </ul>
      ) : null}

      {cards.length && !storyOpen ? (
        <aside
          className="surface-dark absolute end-3 top-16 z-10 w-[min(20rem,45%)] border border-(--line) bg-panel/90 px-3 py-2"
          aria-label={cards[0]!.title[locale]}
          data-testid="scripture-card"
        >
          {cards.map((c) => (
            <div key={c.id}>
              <p className="t-label text-(--accent)" lang={lang}>
                {c.title[locale]}
              </p>
              <p className="t-caption text-(--fg-muted)">{t('scripture')}</p>
              <QuranRefs refs={c.quran_refs} locale={locale} />
              <p className="t-caption mt-1 text-(--fg-muted)" lang={lang}>
                {c.note[locale]}
              </p>
            </div>
          ))}
        </aside>
      ) : null}

      {record && at && !storyOpen ? (
        <section
          aria-live="polite"
          aria-label={t('label')}
          className="surface-dark absolute inset-x-3 bottom-3 max-h-[46%] overflow-y-auto border border-(--line) bg-panel/90 px-4 py-3"
          data-testid="stage-caption"
          ref={captionBox}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="t-caption text-(--fg-muted)">
                {t('stageOf', {
                  n: formatNumber(at.index + 1, locale),
                  count: formatNumber(like.length, locale),
                })}
              </p>
              <h2 className="t-display-md text-(--accent)" lang={lang}>
                {record.title[locale]}
              </h2>
            </div>
            <div className="flex shrink-0 gap-1">
              <button
                type="button"
                onClick={() => go(at.index - 1)}
                disabled={at.index === 0}
                aria-label={t('previous')}
                className="grid size-11 place-items-center border border-(--control-line) disabled:opacity-40"
                data-testid="stage-previous"
              >
                <ChevronIcon to="start" />
              </button>
              <button
                type="button"
                onClick={() => go(at.index + 1)}
                disabled={at.index === like.length - 1}
                aria-label={t('next')}
                className="grid size-11 place-items-center border border-(--control-line) disabled:opacity-40"
                data-testid="stage-next"
              >
                <ChevronIcon to="end" />
              </button>
            </div>
          </div>
          <p className="t-body-sm mt-1 max-w-[70ch]" lang={lang}>
            {record.caption[locale]}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <CertaintyBadge level={record.certainty} locale={locale} />
            {range ? (
              <span className="t-caption text-(--fg-muted)" data-testid="stage-range">
                {t('range', { range })}
              </span>
            ) : null}
            {sea ? (
              <span className="t-caption text-(--fg-muted)" data-testid="sea-level">
                {t('seaLevel', { m: fmtM(sea.m), low: fmtM(sea.low), high: fmtM(sea.high) })}
              </span>
            ) : null}
          </div>
          {shown.length ? (
            <ul className="mt-2 space-y-1" data-testid="globe-effects">
              {shown.map((e) => (
                <li key={e.id} className="t-caption">
                  <span className="text-(--fg)" lang={lang}>
                    {e.title[locale]}
                  </span>{' '}
                  <span className="text-(--fg-muted)" lang={lang}>
                    {e.caption[locale]}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          {globe && paleo ? (
            <p className="t-caption mt-1 text-(--fg-muted)" data-testid="globe-credit">
              {sea ? t('creditShelf') : pair ? t('creditPlates') : t('noContinents')}
            </p>
          ) : null}
          {routes.length ? (
            <p className="t-caption mt-1 text-(--fg-muted)" data-testid="globe-routes-note">
              {t('routesNote')}
            </p>
          ) : null}
          {!motion ? <p className="t-caption mt-2 text-(--fg-muted)">{t('still')}</p> : null}
          <details className="mt-3">
            <summary className="t-label min-h-11 cursor-pointer content-center">
              {t('sources')}
            </summary>
            <ul className="t-caption mt-2 space-y-3" data-testid="stage-sources">
              <SourceList ids={record.source_ids} evidence={record.evidence} sources={sources} />
              {active.map((e) => (
                <li key={e.id}>
                  <p className="flex flex-wrap items-center gap-2" lang={lang}>
                    {e.title[locale]}
                    <CertaintyBadge level={e.certainty} locale={locale} />
                  </p>
                  <ul className="mt-1 space-y-2">
                    <SourceList ids={e.source_ids} evidence={e.evidence} sources={sources} />
                  </ul>
                </li>
              ))}
              {globe && paleo ? (
                <SourceList
                  ids={[
                    paleo.model.source_id,
                    ...(sea ? [paleo.sea_level.source_id, paleo.shelf.source_id] : []),
                  ]}
                  evidence={[]}
                  sources={sources}
                />
              ) : null}
            </ul>
          </details>
        </section>
      ) : null}
    </div>
  );
}
