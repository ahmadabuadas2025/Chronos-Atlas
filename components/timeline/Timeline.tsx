'use client';

import { useLocale, useTranslations } from 'next-intl';
import { lazy, Suspense, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { MinusIcon, MotionIcon, PlusIcon } from '@/components/ui/icons';
import { dirFor, type Locale } from '@/i18n/routing';
import { CONTINENT_COLORS, colors } from '@/lib/design/tokens';
import { ui } from '@/lib/i18n/catalog';
import { rafThrottle } from '@/lib/perf/rafThrottle';
import { useAtlas, useAtlasStoreApi } from '@/lib/store/provider';
import { timePointsEqual } from '@/lib/time/types';
import { formatTime } from '@/lib/time/format';
import { applyAction, keyToAction } from '@/lib/time/keys';
import { ERA_SPANS, SEAM, fromPosition, snapForDrag, toPosition } from '@/lib/time/scale';
import { ticksForView } from '@/lib/time/ticks';
import {
  ZONE_VIEWS,
  MIN_SPAN,
  clampView,
  fromViewFraction,
  revealInView,
  toViewFraction,
  viewsEqual,
  zoomView,
  type View,
  type ZoneView,
} from '@/lib/time/view';
import { TimeLabel } from '@/components/shell/TimeLabel';
import { useElementWidth, useTextMeasure } from './hooks';
import type { TimelineEra, TimelineMarker } from '@/lib/data/timelineLane';
import { MarkerLane } from './MarkerLane';
import { DEEP_TIME_SCENES } from '@/lib/flags';
import { useHandleSpring } from './useHandleSpring';
import { StoryMenu } from '@/components/story/StoryMenu';
import { setDigitStyle, useDigitStyle } from '@/lib/i18n/digits';
import { setMotionSetting, useMotion, useMotionSetting } from '@/lib/motion/settings';
import { EventLane } from './EventLane';
import { FigureLane, ProphetLegend, useRulerLaneTitle } from './FigureLane';
import { BandLane, ERA_ROWS, PeriodLane, type LaneBand } from './PeriodLane';
import { useCountry } from '@/lib/country/context';
import { useLanePrefs } from './LanePrefs';
import {
  CIV_HEADER,
  CIV_ROW_IDS,
  CIV_SUB_ROWS,
  COLLAPSIBLE_LANES,
  civRowHeight,
  timelineRows,
  type CivRowId,
  type LaneId,
} from '@/lib/timeline/lanes';
import { highlightedBands, type CivBand } from '@/lib/timeline/civilizations';

/** The scene stages' lane: its own chunk, loaded only with DEEP_TIME_SCENES on. */
const SceneStageLane = DEEP_TIME_SCENES
  ? lazy(() => import('./SceneStageLane').then((m) => ({ default: m.SceneStageLane })))
  : null;

export type { TimelineEra };

export interface TimelineProps {
  /** Deep-time eras and markers: events from the DataSource (see lib/data/timelineLane.ts). */
  deepEras: TimelineEra[];
  markers: TimelineMarker[];
  /** Starting zoom preset. */
  initialZone?: ZoneView;
  /** Era bands of the Islamic focus (DataSource.getEraBands), shown as a lane in that focus. */
  islamicEras?: LaneBand[];
  /**
   * The civilizations overview, one band list per continent row (lib/timeline/civilizations.ts:
   * the overview records and the early cultures), in every view.
   */
  civilizations?: Partial<Record<CivRowId, CivBand[]>>;
}

const NO_CIV: Partial<Record<CivRowId, CivBand[]>> = {};
const NO_BANDS: CivBand[] = [];
// Row heights and their order: lib/timeline/lanes.ts (`timelineRows`).
const ZOOM_STEP = 2;
/** Play speed: one timeline step every 120 ms. */
const PLAY_MS = 120;

const PlayIcon = () => (
  <svg
    viewBox="0 0 16 16"
    className="size-4 rtl:-scale-x-100"
    aria-hidden="true"
    data-directional="end"
  >
    <path d="M4 2.5v11l9-5.5z" fill="currentColor" />
  </svg>
);
const PauseIcon = () => (
  <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
    <path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" fill="currentColor" />
  </svg>
);
/** Disclosure caret: points down when open, towards the end (mirrored in RTL) when closed. */
const LaneCaret = ({ open }: { open: boolean }) => (
  <svg
    viewBox="0 0 10 10"
    className={`size-2.5 shrink-0 transition-transform ${open ? '' : '-rotate-90 rtl:rotate-90'}`}
    aria-hidden="true"
  >
    <path d="M1 3l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);
const pct = (f: number) => `${f * 100}%`;

/**
 * The global timeline: a two-zone scale (log deep time, era-weighted history), an overview
 * strip with the zoom lens, an axis with non-overlapping ticks, and lanes.
 * The handle is a WAI-ARIA slider; dragging updates the store at most once per frame.
 */
export function Timeline({
  deepEras,
  markers,
  initialZone = 'all',
  islamicEras = [],
  civilizations = NO_CIV,
}: TimelineProps) {
  const locale = useLocale() as Locale;
  const dir = dirFor(locale);
  const t = useTranslations('timeline');
  const tf = useTranslations('figures.lanes');
  const rulersTitle = useRulerLaneTitle(locale);
  const tc = useTranslations('country');
  const ts = useTranslations('deepScenes');
  const country = useCountry();
  const time = useAtlas((s) => s.time);
  const focus = useAtlas((s) => s.focus);
  const islam = focus === 'islam';
  const { open: openLanes, toggle: toggleLane, civClosed, toggleCiv } = useLanePrefs();
  // Map ↔ timeline: the polity under the pointer and the selected one light their bands;
  // a chosen civilization stays lit.
  const hoverPolity = useAtlas((s) => s.hoverPolity);
  const selPolity = useAtlas((s) => s.polity);
  const selCiv = useAtlas((s) =>
    s.selected?.kind === 'civilization' || s.selected?.kind === 'culture' ? s.selected.id : null,
  );
  const civLit = useMemo(
    () => highlightedBands(civilizations, [hoverPolity, selPolity], selCiv),
    [civilizations, hoverPolity, selPolity, selCiv],
  );
  // Where the human record starts on the lanes (Ādam's mark goes before it).
  const earliestBand = useMemo(() => {
    const starts = Object.values(civilizations).flatMap((r) => (r ?? []).map((b) => b.start));
    return starts.length ? Math.min(...starts) : null;
  }, [civilizations]);
  const tcont = useTranslations('timeline.continents');
  const tcf = useTranslations('timeline.civForms');
  const [lanesMenu, setLanesMenu] = useState(false);
  const lanesMenuId = useId();
  const gridRows = {
    gridTemplateRows: timelineRows(openLanes, {
      country: !!country,
      islam,
      scenes: DEEP_TIME_SCENES,
      civClosed,
    }),
  };
  /** The civilizations lane's own rows: its header, then one row per continent. */
  const civRows = {
    gridTemplateRows: [CIV_HEADER, ...CIV_ROW_IDS.map((c) => civRowHeight(!civClosed.has(c)))].join(
      ' ',
    ),
  };
  const laneNames: Record<LaneId, string> = {
    eras: t('laneEras'),
    civilizations: t('laneCivilizations'),
    events: t('laneEvents'),
    markers: t('laneMarkers'),
    prophets: tf('prophets'),
    rulers: rulersTitle,
  };
  const setTime = useAtlas((s) => s.setTime);
  const playing = useAtlas((s) => s.playing);
  const setPlaying = useAtlas((s) => s.setPlaying);
  const store = useAtlasStoreApi();

  // ----- Play: one timeline step every PLAY_MS, until the end or any other input -----
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      if (now - last >= PLAY_MS) {
        last = now;
        const s = store.getState();
        const next = applyAction(s.time, { steps: 1 });
        if (timePointsEqual(next, s.time)) {
          s.setPlaying(false);
          return;
        }
        s.setTime(next);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, store]);

  const [view, setView] = useState<View>(ZONE_VIEWS[initialZone]);
  // Grouped markers and bands zoom the view to their span (with a margin).
  const zoomTo = useCallback((from: number, to: number) => {
    const pad = Math.max((to - from) * 0.6, MIN_SPAN);
    setView(clampView({ start: from - pad, end: to + pad }));
  }, []);
  // Set once React has attached the handlers (tests wait for it before pressing keys).
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const plotRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const probeRef = useRef<HTMLSpanElement>(null);
  const width = useElementWidth(plotRef);
  const measure = useTextMeasure(probeRef, locale);
  const keysId = useId();

  const p = toPosition(time);
  const ticks = useMemo(
    () => ticksForView(view, width, locale, measure),
    [view, width, locale, measure],
  );

  // Keep the handle on screen when time changes from elsewhere (keyboard, URL, markers).
  useEffect(() => {
    setView((v) => revealInView(v, p, 0.02));
  }, [p]);

  // ----- Dragging: one store update per animation frame -----
  const dragging = useRef(false);
  const viewRef = useRef(view);
  viewRef.current = view;
  const throttledSet = useMemo(() => rafThrottle(setTime), [setTime]);
  useEffect(() => () => throttledSet.cancel(), [throttledSet]);

  const positionFromClientX = useCallback(
    (clientX: number) => {
      const rect = plotRef.current!.getBoundingClientRect();
      const f =
        dir === 'rtl' ? (rect.right - clientX) / rect.width : (clientX - rect.left) / rect.width;
      return fromViewFraction(viewRef.current, Math.min(1, Math.max(0, f)));
    },
    [dir],
  );

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('[data-marker]')) return;
    setPlaying(false);
    dragging.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    handleRef.current?.focus({ preventScroll: true });
    throttledSet(snapForDrag(fromPosition(positionFromClientX(e.clientX))));
    e.preventDefault();
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    throttledSet(snapForDrag(fromPosition(positionFromClientX(e.clientX))));
  };
  const endDrag = () => {
    if (!dragging.current) return;
    dragging.current = false;
    throttledSet.flush();
  };

  // ----- Ctrl/⌘ + wheel zooms around the pointer; horizontal wheel pans -----
  useEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const anchor = positionFromClientX(e.clientX);
        setView((v) => zoomView(v, Math.exp(-e.deltaY * 0.002), anchor));
      } else if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        e.preventDefault();
        const sign = dir === 'rtl' ? -1 : 1;
        setView((v) => {
          const shift = ((sign * e.deltaX) / el.clientWidth) * (v.end - v.start);
          return clampView({ start: v.start + shift, end: v.end + shift });
        });
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [dir, positionFromClientX]);

  // ----- Keyboard (slider pattern, direction-aware) -----
  const onKeyDown = (e: React.KeyboardEvent) => {
    const action = keyToAction(e.key, dir);
    if (!action) return;
    e.preventDefault();
    setPlaying(false);
    setTime(applyAction(time, action));
  };

  const zoneButtons: { id: ZoneView; label: string }[] = [
    { id: 'all', label: t('zoomAll') },
    { id: 'deep', label: t('zoomDeep') },
    { id: 'history', label: t('zoomHistory') },
  ];
  const zoomBy = (factor: number) => setView((v) => zoomView(v, factor, p));

  // ----- Era bands (deep eras from data, history eras from the scale) -----
  const bands = [
    ...deepEras.map((e) => ({
      id: e.id,
      p0: toPosition({ kind: 'ago', yearsAgo: e.from }),
      p1: toPosition({ kind: 'ago', yearsAgo: e.to }),
      label: e.label[locale],
      color: e.color,
    })),
    ...ERA_SPANS.map((s) => ({
      id: s.era.id,
      p0: s.p0,
      p1: s.p1,
      label: ui(s.era.labelKey)[locale],
      color: s.era.color,
    })),
  ];

  const handleF = toViewFraction(view, p);
  const motion = useMotion();
  const motionSetting = useMotionSetting();
  const digits = useDigitStyle();
  const handleLine = useRef<HTMLDivElement>(null);
  const handleMark = useRef<HTMLSpanElement>(null);
  useHandleSpring([handleLine, handleMark], handleF, width, {
    enabled: motion,
    rtl: dir === 'rtl',
    dragging,
  });
  const seamF = toViewFraction(view, SEAM);
  // The 44 px target is centred on the handle except near the track's ends, where it stays
  // inside the track (centred at 2026 it stuck out 22 px: 6 px of sideways scroll on a phone);
  // the diamond inside moves back by the same amount, so it still marks the true position.
  const HIT = 44;
  const handleStart = Math.max(-handleF * width, Math.min(-HIT / 2, (1 - handleF) * width - HIT));
  const handleShift = handleStart + HIT / 2;

  /** A collapsible lane's name, as its disclosure button (at least 24 px tall: WCAG 2.5.8). */
  const laneToggle = (id: LaneId, testId?: string) => {
    const open = openLanes.has(id);
    return (
      <button
        type="button"
        aria-expanded={open}
        onClick={() => toggleLane(id)}
        data-lane-toggle={id}
        className="flex min-h-6 min-w-0 items-center gap-1 self-start text-start hover:text-(--fg)"
      >
        <LaneCaret open={open} />
        <span className="truncate" data-testid={testId}>
          {laneNames[id]}
        </span>
      </button>
    );
  };
  /** A collapsed lane keeps a thin row with a dashed rule. */
  const collapsedLane = (id: LaneId) => (
    <div aria-hidden="true" className="relative" data-lane-collapsed={id}>
      <span className="absolute inset-x-0 top-1/2 border-t border-dashed border-(--line)" />
    </div>
  );

  const controls = (
    <div
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
      data-testid="timeline-controls"
    >
      <div role="group" aria-label={t('zoomLabel')} className="flex flex-wrap gap-1.5">
        {zoneButtons.map((z) => (
          <Chip
            key={z.id}
            size="sm"
            pressed={viewsEqual(view, ZONE_VIEWS[z.id])}
            onClick={() => setView(ZONE_VIEWS[z.id])}
            data-zone={z.id}
          >
            {z.label}
          </Chip>
        ))}
      </div>
      <TimeLabel className="t-display-md order-first w-full text-center text-(--accent-strong) sm:order-none sm:w-auto" />
      {/* Wraps (right-aligned) rather than overflowing when a long deep-time label takes the row. */}
      <div className="flex flex-wrap justify-end gap-1.5">
        <Button
          variant="secondary"
          className="gap-2 px-3"
          // The label says what the button does (Play / Pause), so no aria-pressed.
          onClick={() => setPlaying(!playing)}
          data-testid="play"
          data-playing={playing ? 'true' : 'false'}
        >
          {playing ? <PauseIcon /> : <PlayIcon />}
          <span className="t-label">{playing ? t('pause') : t('play')}</span>
        </Button>
        <Button
          variant="secondary"
          className="px-0 aria-pressed:border-(--accent) aria-pressed:text-(--accent-strong)"
          aria-label={t('animations')}
          aria-pressed={motionSetting}
          onClick={() => setMotionSetting(!motionSetting)}
          data-testid="motion-toggle"
          title={t('animationsHint')}
        >
          <MotionIcon />
        </Button>
        {locale === 'ar' ? (
          <Button
            variant="secondary"
            className="px-2 aria-pressed:border-(--accent) aria-pressed:text-(--accent-strong)"
            aria-pressed={digits === 'latn'}
            onClick={() => setDigitStyle(digits === 'latn' ? 'arab' : 'latn')}
            data-testid="digits-toggle"
            title={t('latinDigitsHint')}
          >
            {/* Visible "123" is part of the name (WCAG 2.5.3), the rest is for screen readers. */}
            <span lang="en">123</span>
            <span className="sr-only">{t('latinDigitsName')}</span>
          </Button>
        ) : null}
        {/* Phones have no lane-label column: the lanes are toggled from this menu instead. */}
        <Button
          variant="secondary"
          className="px-3 sm:hidden"
          aria-expanded={lanesMenu}
          aria-controls={lanesMenuId}
          onClick={() => setLanesMenu((v) => !v)}
          data-testid="lanes-menu"
        >
          <span className="t-label">{t('lanes')}</span>
        </Button>
        <StoryMenu />
        <Button
          variant="secondary"
          className="px-0"
          aria-label={t('zoomOut')}
          onClick={() => zoomBy(1 / ZOOM_STEP)}
        >
          <MinusIcon />
        </Button>
        <Button
          variant="secondary"
          className="px-0"
          aria-label={t('zoomIn')}
          onClick={() => zoomBy(ZOOM_STEP)}
        >
          <PlusIcon />
        </Button>
      </div>
      {lanesMenu ? (
        <div
          id={lanesMenuId}
          role="group"
          aria-label={t('lanes')}
          className="flex w-full flex-wrap gap-1.5 sm:hidden"
        >
          {COLLAPSIBLE_LANES.map((id) => (
            <Chip
              key={id}
              size="sm"
              pressed={openLanes.has(id)}
              onClick={() => toggleLane(id)}
              data-lane-chip={id}
            >
              {laneNames[id]}
            </Chip>
          ))}
          {openLanes.has('civilizations')
            ? CIV_ROW_IDS.map((c) => (
                <Chip
                  key={c}
                  size="sm"
                  pressed={!civClosed.has(c)}
                  onClick={() => toggleCiv(c)}
                  data-civ-chip={c}
                >
                  {tcont(c)}
                </Chip>
              ))
            : null}
        </div>
      ) : null}
    </div>
  );

  const track = (
    <>
      <div className="mt-2 grid grid-cols-[minmax(0,1fr)] gap-x-3 sm:grid-cols-[6.5rem_minmax(0,1fr)]">
        {/* Overview strip with the zoom lens (mouse shortcut; the zoom buttons are the accessible path) */}
        <div className="hidden sm:block" />
        <div aria-hidden="true" className="relative mb-1">
          <div className="t-caption flex h-5 text-(--fg-muted)">
            <span className="truncate" style={{ width: pct(SEAM) }}>
              {t('zoneDeep')}
            </span>
            <span className="truncate ps-2">{t('zoneHistory')}</span>
          </div>
          <div
            className="relative h-3 cursor-pointer border border-(--line)"
            title={t('overview')}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const f =
                dir === 'rtl'
                  ? (rect.right - e.clientX) / rect.width
                  : (e.clientX - rect.left) / rect.width;
              setView((v) => {
                const span = v.end - v.start;
                return clampView({ start: f - span / 2, end: f + span / 2 });
              });
            }}
          >
            <div className="absolute inset-y-0 start-0 bg-lapis/35" style={{ width: pct(SEAM) }} />
            <div
              className="absolute inset-y-0 end-0 bg-bronze/60"
              style={{ width: pct(1 - SEAM) }}
            />
            <div
              className="absolute -inset-y-0.5 border-2 border-gold-bright"
              style={{ insetInlineStart: pct(view.start), width: pct(view.end - view.start) }}
              data-testid="lens"
            />
            <div
              className="absolute -inset-y-1 w-0.5 bg-gold-bright"
              style={{ insetInlineStart: pct(p) }}
            />
          </div>
        </div>

        {/* Lane labels: each collapsible lane's name is its toggle (open lanes: cookie, LanePrefs). */}
        <div className="t-caption hidden text-(--fg-muted) sm:grid" style={gridRows}>
          <span />
          {laneToggle('eras')}
          {openLanes.has('civilizations') ? (
            <div className="grid min-w-0" style={civRows} data-testid="civ-labels">
              {laneToggle('civilizations')}
              {CIV_ROW_IDS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-expanded={!civClosed.has(c)}
                  onClick={() => toggleCiv(c)}
                  data-civ-toggle={c}
                  className="flex min-h-6 min-w-0 items-center gap-1 self-start ps-2 text-start hover:text-(--fg)"
                >
                  <LaneCaret open={!civClosed.has(c)} />
                  <span
                    aria-hidden="true"
                    className="inline-block size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: CONTINENT_COLORS[c] }}
                  />
                  <span className="truncate" title={tcont(c)}>
                    {tcont(c)}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            laneToggle('civilizations')
          )}
          {laneToggle('events')}
          {laneToggle('markers')}
          {laneToggle('prophets')}
          {laneToggle('rulers', 'lane-rulers-title')}
          {country ? (
            <span className="self-start pt-0.5" data-testid="lane-periods-title">
              {tc('periods')}
            </span>
          ) : null}
          {islam ? <span /> : null}
          {DEEP_TIME_SCENES ? <span className="self-center">{ts('markers')}</span> : null}
        </div>

        {/* Plot: axis + lanes + handle */}
        <div
          ref={plotRef}
          className="relative grid cursor-ew-resize touch-none overflow-visible select-none"
          style={gridRows}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          data-testid="timeline-plot"
        >
          <span ref={probeRef} className="t-caption invisible absolute" aria-hidden="true">
            0
          </span>

          {/* Axis */}
          <div
            className="relative overflow-hidden border-b border-(--control-line)"
            aria-hidden="true"
            data-testid="axis"
          >
            {seamF > 0 && seamF < 1 ? (
              <>
                <div
                  className="absolute inset-y-0 start-0 bg-lapis/20"
                  style={{ width: pct(seamF) }}
                />
                <div
                  className="absolute inset-y-0 w-px bg-gold/70"
                  style={{ insetInlineStart: pct(seamF) }}
                />
              </>
            ) : seamF >= 1 ? (
              <div className="absolute inset-0 bg-lapis/20" />
            ) : null}
            {width > 0
              ? ticks.map((tick) => (
                  <div
                    key={tick.key}
                    className="absolute inset-y-0"
                    style={{ insetInlineStart: pct(tick.x / width) }}
                  >
                    <span
                      className={`absolute bottom-0 w-px bg-(--fg-muted) ${tick.major ? 'h-2.5' : 'h-1.5'}`}
                    />
                    <span
                      className="t-caption absolute top-1 -translate-x-1/2 whitespace-nowrap text-(--fg) rtl:translate-x-1/2"
                      data-tick
                    >
                      {tick.label}
                    </span>
                  </div>
                ))
              : null}
          </div>

          {/* Eras lane */}
          {openLanes.has('eras') ? (
            <ul className="relative overflow-hidden" aria-label={t('laneEras')}>
              {bands.map((b) => {
                const f0 = Math.max(0, toViewFraction(view, b.p0));
                const f1 = Math.min(1, toViewFraction(view, b.p1));
                if (f1 <= 0 || f0 >= 1 || f1 - f0 <= 0) return null;
                return (
                  <li
                    key={b.id}
                    className={`fx-era t-caption absolute inset-y-0.5 overflow-hidden border-t-2 bg-(--bg) leading-6 whitespace-nowrap text-(--fg) [&:lang(ar)]:text-[0.8125rem] ${(f1 - f0) * width >= 16 ? 'px-1' : ''}`}
                    style={{
                      insetInlineStart: pct(f0),
                      width: `calc(${pct(f1 - f0)} - 1px)`,
                      borderTopColor: colors[b.color],
                    }}
                    title={b.label}
                  >
                    {/* Too narrow for a label: the name stays in the title. */}
                    {(f1 - f0) * width >= 16 ? (
                      <span className="block truncate">{b.label}</span>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            collapsedLane('eras')
          )}

          {/* Civilizations overview: a header row, then one row per continent (each collapsible;
          two band rows, the rest of a crowded stretch is a "+N"; a handover year shares a row). */}
          {openLanes.has('civilizations') ? (
            <div className="grid min-w-0" style={civRows} data-testid="lane-civilizations">
              {/* Legend: how cultures, periods and states are drawn (PeriodLane data-form). */}
              <ul
                className="t-caption flex min-w-0 items-center gap-x-3 overflow-hidden ps-1 whitespace-nowrap text-(--fg-muted)"
                aria-label={tcf('legend')}
                data-testid="civ-legend"
              >
                {(['state', 'culture', 'period'] as const).map((f) => (
                  <li key={f} className="flex items-center gap-1" data-civ-legend={f}>
                    <span
                      aria-hidden="true"
                      className={`inline-block w-5 text-(--fg) ${f === 'state' ? 'h-1.5 bg-current' : f === 'period' ? 'h-[3px] bg-current' : 'h-[3px] bg-[repeating-linear-gradient(135deg,currentColor_0_2px,transparent_2px_4px)]'}`}
                    />
                    {tcf(f)}
                  </li>
                ))}
              </ul>
              {CIV_ROW_IDS.map((c) =>
                civClosed.has(c) ? (
                  <div key={c} aria-hidden="true" className="relative" data-civ-collapsed={c}>
                    <span
                      className="absolute inset-x-0 top-1/2 border-t border-dashed"
                      style={{ borderColor: CONTINENT_COLORS[c] }}
                    />
                  </div>
                ) : (
                  <div key={c} className="relative min-w-0" data-civ-row={c}>
                    <BandLane
                      view={view}
                      width={width}
                      locale={locale}
                      measure={measure}
                      bands={civilizations[c] ?? NO_BANDS}
                      maxRows={CIV_SUB_ROWS}
                      handover
                      highlight={civLit}
                      testId={`lane-civ-${c}`}
                      label={t('continentLane', { continent: tcont(c) })}
                      empty=""
                      onZoomTo={zoomTo}
                    />
                  </div>
                ),
              )}
            </div>
          ) : (
            collapsedLane('civilizations')
          )}

          {/* Ranked events (tiers follow the zoom) */}
          {openLanes.has('events') ? (
            <EventLane
              view={view}
              width={width}
              locale={locale}
              measure={measure}
              onZoomTo={zoomTo}
            />
          ) : (
            collapsedLane('events')
          )}

          {/* Deep-time markers lane */}
          {openLanes.has('markers') ? (
            <MarkerLane
              markers={markers}
              view={view}
              width={width}
              locale={locale}
              onSelect={setTime}
              onZoomTo={zoomTo}
            />
          ) : (
            collapsedLane('markers')
          )}

          {/* People: Prophets and Rulers */}
          {openLanes.has('prophets') ? (
            <FigureLane
              kind="prophets"
              earliest={earliestBand}
              view={view}
              width={width}
              locale={locale}
              measure={measure}
              onZoomTo={zoomTo}
            />
          ) : (
            collapsedLane('prophets')
          )}
          {openLanes.has('rulers') ? (
            <FigureLane
              kind="rulers"
              view={view}
              width={width}
              locale={locale}
              measure={measure}
              onZoomTo={zoomTo}
            />
          ) : (
            collapsedLane('rulers')
          )}
          {country ? (
            <PeriodLane
              view={view}
              width={width}
              locale={locale}
              measure={measure}
              onZoomTo={zoomTo}
            />
          ) : null}
          {islam ? (
            <BandLane
              view={view}
              width={width}
              locale={locale}
              measure={measure}
              bands={islamicEras}
              maxRows={ERA_ROWS}
              handover
              testId="lane-islamic-eras"
              label={t('laneIslamicEras')}
              empty={t('noIslamicEras')}
              onZoomTo={zoomTo}
            />
          ) : null}
          {SceneStageLane ? (
            <Suspense fallback={<div />}>
              <SceneStageLane view={view} width={width} locale={locale} />
            </Suspense>
          ) : null}

          {/* Handle: the slider */}
          {handleF >= 0 && handleF <= 1 ? (
            <div
              className="pointer-events-none absolute inset-y-0 z-10 w-0"
              style={{ insetInlineStart: pct(handleF) }}
            >
              <div ref={handleLine} className="absolute inset-y-0 -ms-px w-0.5 bg-gold-bright" />
              <div
                ref={handleRef}
                role="slider"
                tabIndex={0}
                aria-label={t('slider')}
                aria-orientation="horizontal"
                aria-valuemin={0}
                aria-valuemax={1000}
                aria-valuenow={Math.round(p * 1000)}
                aria-valuetext={formatTime(time, locale, { hijri: focus === 'islam' })}
                aria-describedby={keysId}
                onKeyDown={onKeyDown}
                data-testid="timeline-handle"
                className="pointer-events-auto absolute top-0 grid size-11 cursor-grab place-items-center rounded-full outline-offset-0 active:cursor-grabbing"
                style={{ marginInlineStart: handleStart }}
              >
                <span
                  ref={handleMark}
                  className="relative size-4 rotate-45 border-2 border-obsidian bg-gold-bright shadow-[0_0_0_1px_var(--color-gold)]"
                  style={{ insetInlineStart: -handleShift }}
                />
              </div>
            </div>
          ) : null}
        </div>
      </div>
      <div className="sm:ps-[calc(6.5rem+0.75rem)]">
        {openLanes.has('prophets') ? <ProphetLegend /> : null}
      </div>
      <p id={keysId} className="sr-only">
        {t('keys')}
      </p>
    </>
  );

  return (
    <section
      aria-label={t('label')}
      className="surface-dark border-t border-(--line) px-4 pt-2 pb-3"
      data-testid="timeline"
      data-hydrated={hydrated ? 'true' : 'false'}
    >
      {controls}
      {track}
    </section>
  );
}
