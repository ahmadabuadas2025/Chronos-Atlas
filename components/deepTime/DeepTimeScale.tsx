'use client';

import { IntroButton } from '@/components/intro/IntroButton';
import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useElementWidth, useTextMeasure } from '@/components/timeline/hooks';
import { useRouter } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import type { TimelineEra, TimelineMarker } from '@/lib/data/timelineLane';
import {
  agoToFraction,
  clusterMarkers,
  decadeTicks,
  fitDeepView,
  FULL_VIEW,
  inView,
  mixViews,
  zoomDeepView,
  type DeepView,
} from '@/lib/deepTime/scale';
import { colors } from '@/lib/design/tokens';
import { ease, useReducedMotion } from '@/lib/motion';
import { useAtlas, useAtlasStoreApi } from '@/lib/store/provider';
import { formatNumber } from '@/lib/i18n/text';
import { formatTime } from '@/lib/time/format';
import { MIN_YEAR } from '@/lib/time/types';
import { serializeUrlState } from '@/lib/url/state';
import { ChevronIcon } from '@/components/ui/icons';

const pct = (f: number) => `${f * 100}%`;
const ago = (yearsAgo: number) => ({ kind: 'ago' as const, yearsAgo });
const ZOOM_MS = 450;
const SEAM_MS = 900;

/**
 * The deep-time view: a logarithmic scale from 13.82 billion years ago to 5000 BCE with the
 * eon and era bands, spans as bands (the Great Oxidation Event) and the sourced markers.
 * Markers closer than 28px are one cluster: choosing it zooms to them, and they split.
 * Choosing a marker moves time there and opens its card in the Chronicle. At the 5000 BCE end
 * the view zooms on into recorded history and opens the world map at that moment.
 */
export function DeepTimeScale({
  eras,
  markers,
}: {
  eras: TimelineEra[];
  markers: TimelineMarker[];
}) {
  const t = useTranslations('deepTime');
  const locale = useLocale() as Locale;
  const store = useAtlasStoreApi();
  const router = useRouter();
  const reduced = useReducedMotion();
  const time = useAtlas((s) => s.time);
  const focus = useAtlas((s) => s.focus);
  const track = useRef<HTMLDivElement>(null);
  const width = useElementWidth(track);
  const probe = useRef<HTMLSpanElement>(null);
  const measure = useTextMeasure(probe, locale);
  const [view, setView] = useState<DeepView>(FULL_VIEW);
  const [leaving, setLeaving] = useState(false);
  const anim = useRef<number | null>(null);
  const viewRef = useRef(view);
  viewRef.current = view;

  const animateTo = useCallback(
    (target: DeepView, ms = ZOOM_MS, done?: () => void) => {
      if (anim.current !== null) cancelAnimationFrame(anim.current);
      if (reduced) {
        setView(target);
        done?.();
        return;
      }
      const from = viewRef.current;
      const t0 = performance.now();
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / ms);
        setView(mixViews(from, target, ease(k)));
        if (k < 1) anim.current = requestAnimationFrame(step);
        else {
          anim.current = null;
          done?.();
        }
      };
      anim.current = requestAnimationFrame(step);
    },
    [reduced],
  );
  useEffect(
    () => () => {
      if (anim.current !== null) cancelAnimationFrame(anim.current);
    },
    [],
  );

  /** Zoom on through 5000 BCE into the world map at that moment (focus kept). */
  const enterHistory = useCallback(() => {
    if (leaving) return;
    setLeaving(true);
    // From deep time: 5000 BCE. Already in recorded history (keyboard): that moment.
    const now = store.getState().time;
    const at = now.kind === 'year' ? now : ({ kind: 'year', year: MIN_YEAR } as const);
    const qs = serializeUrlState({ time: at, focus });
    // Object form: the locale-aware router drops a query given inside a string href.
    const query = Object.fromEntries(new URLSearchParams(qs));
    animateTo({ start: 1 - 0.0005, end: 1 }, SEAM_MS, () => router.push({ pathname: '/', query }));
  }, [animateTo, focus, leaving, router, store]);

  const nowF = time.kind === 'ago' ? agoToFraction(time.yearsAgo) : 1;
  const nowX = inView(view, nowF);

  const placed = useMemo(
    () => clusterMarkers(markers, (m) => inView(view, agoToFraction(m.start.value)) * width, width),
    [markers, view, width],
  );

  const select = (m: TimelineMarker) => {
    const s = store.getState();
    s.setPlaying(false);
    s.setTime(ago(m.start.value));
    s.openEvent(m.id, { deep: true, from: 'lane' });
  };

  const label = (l: { en: string; ar: string }) => (locale === 'ar' ? l.ar : l.en);
  // Axis labels: kept in the track and never overlapping (greedy, left to right).
  const ticks = useMemo(() => {
    const out: { y: number; x: number; w: number; text: string }[] = [];
    let right = -Infinity;
    for (const [y, f] of decadeTicks(view)) {
      const text = formatTime(ago(y), locale);
      const w = Math.ceil(measure(text)) + 4;
      const x = Math.min(Math.max(0, f * width - w / 2), width - w);
      if (x < right + 12) continue;
      out.push({ y, x, w, text });
      right = x + w;
    }
    return out;
  }, [view, width, locale, measure]);

  return (
    <div
      className="flex h-full flex-col gap-3 p-4"
      data-testid="deep-scale"
      data-view={`${view.start.toFixed(4)},${view.end.toFixed(4)}`}
      data-leaving={leaving || undefined}
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="t-caption me-auto text-(--fg-muted)">{t('scaleLabel')}</p>
        <button
          type="button"
          className="t-label min-h-11 border border-(--control-line) px-3 hover:text-(--accent-strong)"
          onClick={() => animateTo(zoomDeepView(view, 0.5, Math.min(1, Math.max(0, nowX))))}
          data-testid="deep-zoom-in"
        >
          {t('zoomIn')}
        </button>
        <button
          type="button"
          className="t-label min-h-11 border border-(--control-line) px-3 hover:text-(--accent-strong)"
          onClick={() => animateTo(zoomDeepView(view, 2, 0.5))}
          data-testid="deep-zoom-out"
        >
          {t('zoomOut')}
        </button>
        <button
          type="button"
          className="t-label min-h-11 border border-(--control-line) px-3 hover:text-(--accent-strong)"
          onClick={() => animateTo(FULL_VIEW)}
        >
          {t('whole')}
        </button>
      </div>

      <div
        ref={track}
        className="relative min-h-0 flex-1 select-none"
        onWheel={(e) => {
          if (!e.ctrlKey && !e.metaKey) return;
          e.preventDefault();
          const box = e.currentTarget.getBoundingClientRect();
          const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
          const f = (rtl ? box.right - e.clientX : e.clientX - box.left) / box.width;
          const next = zoomDeepView(view, e.deltaY < 0 ? 0.8 : 1.25, f);
          // Zooming in at the seam itself carries on into recorded history.
          if (e.deltaY < 0 && view.end >= 1 && f > 0.97 && view.end - view.start <= 0.03)
            enterHistory();
          else setView(next);
        }}
      >
        {/* Eon and era bands. */}
        <ul aria-label={t('eons')} className="absolute inset-x-0 top-0 h-14">
          {eras.map((e) => {
            const a = inView(view, agoToFraction(e.from));
            const z = inView(view, agoToFraction(e.to));
            if (z < 0 || a > 1) return null;
            const x0 = Math.max(0, a);
            const x1 = Math.min(1, z);
            const w = (x1 - x0) * width;
            const text = label(e.label);
            return (
              <li
                key={e.id}
                data-era={e.id}
                className="absolute inset-y-0 overflow-hidden border-e border-obsidian"
                style={{
                  insetInlineStart: pct(x0),
                  width: pct(x1 - x0),
                  backgroundColor: `color-mix(in srgb, ${colors[e.color]} 55%, transparent)`,
                }}
                title={text}
              >
                {w > text.length * 7 + 12 ? (
                  <span className="t-caption block truncate px-1.5 pt-1 text-parchment">
                    {text}
                  </span>
                ) : (
                  <span className="sr-only">{text}</span>
                )}
              </li>
            );
          })}
        </ul>

        {/* Spans (bands) and published ranges, under the markers. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-16 h-10">
          {markers.map((m) => {
            const out = [];
            if (m.end) {
              const a = inView(view, agoToFraction(m.start.value));
              const z = inView(view, agoToFraction(m.end.value));
              if (z >= 0 && a <= 1)
                out.push(
                  <span
                    key="band"
                    data-testid={`deep-band-${m.id}`}
                    className="absolute top-3 h-2 border-y border-gold/80 bg-gold/40"
                    style={{
                      insetInlineStart: pct(Math.max(0, a)),
                      width: `max(2px, ${pct(Math.min(1, z) - Math.max(0, a))})`,
                    }}
                  />,
                );
            }
            for (const b of m.end ? [m.start, m.end] : [m.start]) {
              if (b.earliest === null || b.latest === null) continue;
              const a = inView(view, agoToFraction(b.earliest));
              const z = inView(view, agoToFraction(b.latest));
              if (z < 0 || a > 1) continue;
              out.push(
                <span
                  key={`r${b.value}`}
                  className="absolute top-8 h-px bg-gold/70"
                  style={{
                    insetInlineStart: pct(Math.max(0, a)),
                    width: pct(Math.min(1, z) - Math.max(0, a)),
                  }}
                />,
              );
            }
            return <span key={m.id}>{out}</span>;
          })}
        </div>

        {/* Markers and clusters: 44px targets. */}
        <ul aria-label={t('markers')} className="absolute inset-x-0 top-[6.5rem] h-12">
          {placed.map((p) => {
            const one = p.items.length === 1 ? p.items[0]! : null;
            const names = p.items.map((m) => label(m.label));
            return (
              <li
                key={p.items.map((m) => m.id).join('+')}
                className="absolute top-0 w-0"
                style={{ insetInlineStart: p.x }}
                data-marker
              >
                {one ? (
                  <button
                    type="button"
                    className="group absolute top-0 -ms-[22px] grid h-11 w-11 place-items-center"
                    aria-label={`${names[0]}, ${formatTime(ago(one.start.value), locale)}`}
                    title={names[0]}
                    onClick={() => select(one)}
                    data-testid={`deep-marker-${one.id}`}
                  >
                    <span
                      aria-hidden="true"
                      className="size-3 rotate-45 border border-gold bg-obsidian group-hover:bg-gold"
                    />
                  </button>
                ) : (
                  <button
                    type="button"
                    className="t-caption absolute top-0 -ms-[22px] grid h-11 w-11 place-items-center"
                    aria-label={t('cluster', {
                      count: formatNumber(p.items.length, locale),
                      names: names.join(', '),
                    })}
                    title={names.join(' · ')}
                    onClick={() => {
                      const fs = p.items.map((m) => agoToFraction(m.start.value));
                      animateTo(fitDeepView(Math.min(...fs), Math.max(...fs), 0.6));
                    }}
                    data-testid="deep-cluster"
                    data-count={p.items.length}
                    data-ids={p.items.map((m) => m.id).join(' ')}
                  >
                    <span
                      aria-hidden="true"
                      className="grid size-7 place-items-center rounded-full border border-gold bg-obsidian text-gold"
                    >
                      {formatNumber(p.items.length, locale)}
                    </span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>

        {/* Axis. */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-[10rem] h-10 border-t border-(--line)"
        >
          {ticks.map((k) => (
            <span
              key={k.y}
              className="t-caption absolute top-1 whitespace-nowrap text-(--fg-muted)"
              style={{ insetInlineStart: k.x, width: k.w }}
              data-tick
            >
              <bdi>{k.text}</bdi>
            </span>
          ))}
          <span ref={probe} className="t-caption invisible absolute" />
        </div>

        {/* The current moment. */}
        {nowX >= 0 && nowX <= 1 ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 h-[10rem] w-px bg-gold-bright"
            style={{ insetInlineStart: pct(nowX) }}
            data-testid="deep-now"
          />
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3">
        <IntroButton />
        {time.kind === 'year' ? (
          <p className="t-body-sm text-(--fg-muted)" data-testid="deep-in-history">
            {t('inHistory')}
          </p>
        ) : null}
        <button
          type="button"
          className="t-label inline-flex min-h-11 items-center gap-1.5 border border-(--accent) px-4 text-(--accent) hover:text-(--accent-strong)"
          onClick={enterHistory}
          data-testid="deep-to-history"
        >
          {time.kind === 'year' ? t('openWorld') : t('toHistory')}
          <ChevronIcon to="end" />
        </button>
      </div>
    </div>
  );
}
