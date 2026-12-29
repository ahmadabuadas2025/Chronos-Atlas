'use client';

import { Component, lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/routing';
import type { DeepTimeStagesView } from '@/lib/data/source';
import { stageAnchor, stageAt, type StageLike } from '@/lib/deepTime/stages';
import { useMotion } from '@/lib/motion/settings';
import { useAtlas, useAtlasStoreApi } from '@/lib/store/provider';
import { formatRange, formatTime } from '@/lib/time/format';
import { formatNumber } from '@/lib/i18n/text';
import { CertaintyBadge } from '@/components/ui/CertaintyBadge';
import { ChevronIcon } from '@/components/ui/icons';

/** The WebGL part (three.js), its own chunk. */
const CosmosCanvas = lazy(() => import('./CosmosCanvas'));

let request: Promise<DeepTimeStagesView> | null = null;
/** The stages and their sources (`/api/deep-scenes`, static), fetched once per visit. */
function loadStages(): Promise<DeepTimeStagesView> {
  request ??= fetch('/api/deep-scenes').then((r) => {
    if (!r.ok) throw new Error(`deep-scenes ${r.status}`);
    return r.json() as Promise<DeepTimeStagesView>;
  });
  return request;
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

/** The deep-time scene in the map panel (loaded by DeepTimeStageSwitch before 10,000 BCE). */
export default function DeepTimeStage() {
  const t = useTranslations('deepScenes');
  const locale = useLocale() as Locale;
  const store = useAtlasStoreApi();
  const time = useAtlas((s) => s.time);
  const storyOpen = useAtlas((s) => s.story !== null);
  const motion = useMotion();
  const [data, setData] = useState<DeepTimeStagesView | null>(null);
  const [gl, setGl] = useState<boolean | null>(null);
  const [quality, setQuality] = useState(0);

  useEffect(() => {
    let alive = true;
    loadStages().then(
      (d) => alive && setData(d),
      () => alive && setData({ stages: [], sources: [] }),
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
        start: 'ago' in s.start ? s.start.ago : 0,
        moment: s.moment,
      })),
    [stages],
  );
  const yearsAgo = time.kind === 'ago' ? time.yearsAgo : 0;
  const at = like.length ? stageAt(like, yearsAgo) : null;
  const record = at ? stages[at.index]! : null;
  const sources = useMemo(() => new Map((data?.sources ?? []).map((s) => [s.id, s])), [data]);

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
  const lang = locale === 'ar' ? 'ar' : 'en';

  return (
    <div
      className="surface-obsidian absolute inset-0 z-10 overflow-hidden bg-obsidian"
      data-testid="deep-time-stage"
      data-stage={at?.stage.id ?? ''}
      data-scene={at?.stage.scene ?? ''}
      data-progress={at ? at.progress.toFixed(3) : ''}
      data-motion={motion ? 'on' : 'off'}
      data-quality={quality}
    >
      {at && gl ? (
        <CanvasBoundary fallback={null}>
          <Suspense fallback={null}>
            <CosmosCanvas
              stage={at.stage.id}
              progress={at.progress}
              beforeStart={yearsAgo > at.stage.start}
              motion={motion}
              onLevel={setQuality}
            />
          </Suspense>
        </CanvasBoundary>
      ) : null}
      {gl === false ? (
        <p className="t-body-sm absolute inset-x-4 top-14 text-(--fg-muted)" data-testid="no-webgl">
          {t('noWebgl')}
        </p>
      ) : null}

      {at ? (
        <p
          className="t-caption absolute start-3 top-3 border border-(--line) bg-panel/85 px-3 py-1 text-(--fg)"
          data-testid="stage-label"
        >
          {t('stageLabel', { scene: t(`scenes.${at.stage.scene}`), time: timeText })}
        </p>
      ) : null}

      {record && at && !storyOpen ? (
        <section
          aria-live="polite"
          aria-label={t('label')}
          className="surface-dark absolute inset-x-3 bottom-3 max-h-[46%] overflow-y-auto border border-(--line) bg-panel/90 px-4 py-3"
          data-testid="stage-caption"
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
          </div>
          {!motion ? <p className="t-caption mt-2 text-(--fg-muted)">{t('still')}</p> : null}
          {yearsAgo < 4_500_000_000 ? (
            <p className="t-caption mt-2 text-(--fg-muted)" data-testid="scene-in-development">
              {t('inDevelopment')}
            </p>
          ) : null}
          <details className="mt-3">
            <summary className="t-label min-h-11 cursor-pointer content-center">
              {t('sources')}
            </summary>
            <ul className="t-caption mt-2 space-y-3" data-testid="stage-sources">
              {record.source_ids.map((id) => {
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
                    {s?.publisher ? (
                      <span className="text-(--fg-muted)"> · {s.publisher}</span>
                    ) : null}
                    <ul className="mt-1 space-y-1">
                      {record.evidence
                        .filter((e) => e.source_id === id)
                        .map((e, k) => (
                          <li key={k} className="text-(--fg-muted)">
                            <q lang="en">{e.quote}</q>
                            {e.locator ? <span> ({e.locator})</span> : null}
                          </li>
                        ))}
                    </ul>
                  </li>
                );
              })}
            </ul>
          </details>
        </section>
      ) : null}
    </div>
  );
}
