'use client';

import { visibleRegion } from '@/lib/map/regions';
import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { memo, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { dirFor, type Locale } from '@/i18n/routing';
import { useChronicleData } from '@/lib/chronicle/useChronicleData';
import { whenRange, yearsAgoOf } from '@/lib/chronicle/select';
import type { AtlasEvent } from '@/lib/data/schema';
import {
  boundToTime,
  eventStart,
  nearestEvent,
  topEvents,
  topWindow,
  windowFraction,
} from '@/lib/events/topEvents';
import { EASE } from '@/lib/motion';
import { useAtlas, useAtlasStoreApi } from '@/lib/store/provider';
import { formatRange, formatTime } from '@/lib/time/format';
import type { TimePoint } from '@/lib/time/types';
import type { FocusMode } from '@/lib/url/state';

const STAGGER = 0.18;
const RISE = 14;

/**
 * Top events window, above the timeline: the six most important events around the moment
 * (window sized by era, lib/events/topEvents.ts), in time order, the nearest one in gold, and
 * a bar with a "now" diamond for where the moment sits in the window. The box has a fixed
 * height; with no events in the window it collapses to one line. The height it gives up goes
 * to a spacer at the end of the page column (`--top-events-free` on <main>, AppShell), both
 * animated together (`.fx-height`), so the map above never changes size. Published records
 * only (religious events stay hidden until approved, as everywhere).
 */
interface WindowView {
  list: AtlasEvent[] | null;
  nearest: string | null;
  key: string;
}

/** Display text of the window: "67 CE – 167 CE"; Islamic focus "630 CE – 650 CE · 8–30 AH". */
function rangeText(win: [number, number], locale: Locale, hijri: boolean) {
  return formatRange(boundToTime(win[0]), boundToTime(win[1]), locale, { hijri });
}

const pct = (f: number) => `${f * 100}%`;
/** Scrubbing (see the effect in TopEvents): changes closer than BURST_MS form a burst, and
 *  the window updates after SETTLE_MS of stillness. */
const BURST_MS = 100;
const SETTLE_MS = 200;
const PULSE = { scale: [1, 1.45, 1], transition: { duration: 0.9, repeat: Infinity, ease: EASE } };
const STILL = { scale: 1, transition: { duration: 0 } };
/** Box heights (Tailwind h-[13.5rem] / h-14): full and collapsed to one line. */
const FREE_WHEN_EMPTY = 'calc(13.5rem - 3.5rem)';

export function TopEvents() {
  const locale = useLocale() as Locale;
  const t = useTranslations('topEvents');
  const data = useChronicleData();
  const store = useAtlasStoreApi();
  const focus = useAtlas((s) => s.focus);
  const playing = useAtlas((s) => s.playing);
  const reduced = useReducedMotion();
  const hijri = focus === 'islam';

  // React renders only when the cards or the highlight change. The range text, the "now"
  // diamond and the event ticks follow the moment by direct DOM writes.
  const rangeRef = useRef<HTMLElement>(null);
  const nowRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<WindowView>({ list: null, nearest: null, key: '' });
  const sectionRef = useRef<HTMLElement>(null);
  // Before the data has loaded the box stays full height (most moments have events).
  const empty = view.list !== null && view.list.length === 0;
  useLayoutEffect(() => {
    const main = sectionRef.current?.closest('main');
    main?.style.setProperty('--top-events-free', empty ? FREE_WHEN_EMPTY : '0px');
  }, [empty]);

  useLayoutEffect(() => {
    /** Range text, "now" diamond and event ticks: direct DOM writes, no render. */
    const follow = (time: TimePoint, focusNow: FocusMode) => {
      const win = topWindow(time);
      if (rangeRef.current)
        rangeRef.current.textContent = rangeText(win, locale, focusNow === 'islam');
      if (nowRef.current)
        nowRef.current.style.insetInlineStart = pct(windowFraction(win, yearsAgoOf(time)));
      for (const el of barRef.current?.querySelectorAll<HTMLElement>('[data-a]') ?? []) {
        const a = windowFraction(win, Number(el.dataset.a));
        const z = windowFraction(win, Number(el.dataset.z));
        el.style.insetInlineStart = pct(a);
        el.style.width = pct(z - a);
      }
    };
    /** Which cards, and which one is nearest: a React render only when that changes. */
    const choose = (time: TimePoint, focusNow: FocusMode) => {
      const list = data ? topEvents(data.events, time, { focus: focusNow }) : null;
      const nearest = list ? (nearestEvent(list, time)?.id ?? null) : null;
      const key = `${data ? 'd' : ''}|${list?.map((e) => e.id).join(',') ?? ''}|${nearest ?? ''}`;
      setView((v) => (v.key === key ? v : { list, nearest, key }));
    };
    const now = () => {
      const s = store.getState();
      return [s.time, s.focus] as const;
    };
    follow(...now());
    choose(...now());

    // A change that comes less than BURST_MS after the last one is a scrub (drag, held key):
    // the window then holds still until SETTLE_MS of stillness (the exact moment is on the
    // timeline handle), because any repaint here while the map redraws every frame costs the
    // map its 60 fps. Play (one step per 120 ms) is not a burst: every step updates.
    let lastChange = 0;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      settleTimer = undefined;
      follow(...now());
      choose(...now());
    };
    const unsubscribe = store.subscribe((n, p) => {
      if (n.time === p.time && n.focus === p.focus) return;
      const at = performance.now();
      const burst = at - lastChange < BURST_MS;
      lastChange = at;
      clearTimeout(settleTimer);
      if (burst) settleTimer = setTimeout(update, SETTLE_MS);
      else update();
    });
    return () => {
      unsubscribe();
      clearTimeout(settleTimer);
    };
  }, [store, data, locale]);

  const s0 = store.getState();
  const win0 = topWindow(s0.time);
  const pulsing = playing && !reduced;

  return (
    <section
      ref={sectionRef}
      aria-labelledby="top-events-title"
      className={`surface-dark fx-height mx-4 my-3 flex shrink-0 flex-col overflow-hidden border border-(--line) px-4 py-3 ${empty ? 'h-14' : 'h-[13.5rem]'}`}
      data-testid="top-events"
      data-collapsed={empty ? 'true' : 'false'}
    >
      <div
        className={`flex items-baseline justify-between gap-x-4 ${empty ? 'flex-nowrap' : 'flex-wrap'}`}
      >
        <h2 id="top-events-title" className="t-label shrink-0 text-(--accent)">
          {t('title')}
        </h2>
        {empty ? (
          // One line: the message truncates (full text in the title) before the range does.
          <p
            className="t-body-sm min-w-0 flex-1 truncate text-(--fg-muted)"
            data-testid="top-events-empty"
            title={t('none')}
          >
            {t('none')}
          </p>
        ) : null}
        <p className="t-caption shrink-0 text-(--fg-muted)">
          <bdi ref={rangeRef} data-testid="top-events-range">
            {rangeText(win0, locale, hijri)}
          </bdi>
        </p>
      </div>
      {empty ? null : (
        <>
          <div
            ref={barRef}
            className="relative mt-2 mb-1 h-4"
            role="img"
            aria-label={t('position')}
            data-testid="top-events-bar"
          >
            <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-(--control-line)" />
            {(view.list ?? []).map((e) => {
              const [a, z] = whenRange(e.when);
              const fa = windowFraction(win0, a);
              const fz = windowFraction(win0, z);
              return (
                <span
                  key={e.id}
                  data-a={a}
                  data-z={z}
                  className={`absolute top-1/2 h-1.5 min-w-1 -translate-y-1/2 ${e.id === view.nearest ? 'bg-gold-bright' : 'bg-(--fg-muted)'}`}
                  style={{ insetInlineStart: pct(fa), width: pct(fz - fa) }}
                />
              );
            })}
            <m.span
              ref={nowRef}
              aria-hidden="true"
              data-testid="top-events-now"
              className="absolute top-1/2 -ms-1.5 size-3 -translate-y-1/2 rotate-45 border border-obsidian bg-gold-bright"
              style={{ insetInlineStart: pct(windowFraction(win0, yearsAgoOf(s0.time))) }}
              animate={pulsing ? PULSE : STILL}
              data-pulsing={pulsing ? 'true' : 'false'}
            />
          </div>
          <Cards list={view.list ?? []} nearest={view.nearest} locale={locale} hijri={hijri} />
        </>
      )}
    </section>
  );
}

const Cards = memo(function Cards({
  list,
  nearest,
  locale,
  hijri,
}: {
  list: AtlasEvent[];
  nearest: string | null;
  locale: Locale;
  hijri: boolean;
}) {
  const t = useTranslations('topEvents');
  const tc = useTranslations('chronicle');
  const store = useAtlasStoreApi();
  const reduced = useReducedMotion();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const dir = dirFor(locale);

  const open = (e: AtlasEvent) => {
    const s = store.getState();
    s.setPlaying(false);
    s.setTime(eventStart(e));
    const region = visibleRegion(e.place);
    if (region) s.fitBounds(region.bbox);
    else if (e.place) s.flyTo(e.place.lon, e.place.lat);
    s.openEvent(e.id, { from: 'top' });
  };

  // Arrow keys move between cards (mirrored in RTL); Home/End to the ends.
  const onKey = (ev: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const next = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const prev = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    const to =
      ev.key === next
        ? Math.min(list.length - 1, i + 1)
        : ev.key === prev
          ? Math.max(0, i - 1)
          : ev.key === 'Home'
            ? 0
            : ev.key === 'End'
              ? list.length - 1
              : null;
    if (to === null) return;
    ev.preventDefault();
    refs.current[to]?.focus();
  };

  const focusIndex = Math.max(
    0,
    list.findIndex((e) => e.id === nearest),
  );

  return (
    <ol
      className="mt-1 grid min-h-0 flex-1 auto-cols-[minmax(10rem,1fr)] grid-flow-col gap-2 overflow-x-auto"
      aria-label={t('title')}
    >
      <AnimatePresence initial={false} mode="popLayout">
        {list.map((e, i) => {
          const hot = e.id === nearest;
          const when = eventStart(e);
          return (
            <m.li
              key={e.id}
              className="min-w-0"
              initial={reduced ? false : { opacity: 0, y: RISE }}
              animate={{
                opacity: 1,
                y: 0,
                transition: reduced
                  ? { duration: 0 }
                  : { duration: 0.32, ease: EASE, delay: i * STAGGER },
              }}
              exit={{ opacity: 0, transition: { duration: reduced ? 0 : 0.2 } }}
            >
              <button
                ref={(el) => {
                  refs.current[i] = el;
                }}
                type="button"
                tabIndex={i === focusIndex ? 0 : -1}
                onKeyDown={(ev) => onKey(ev, i)}
                onFocus={() => {
                  // Roving focus: the focused card is the one Tab returns to.
                  refs.current.forEach((b, j) => b?.setAttribute('tabindex', j === i ? '0' : '-1'));
                }}
                onClick={() => open(e)}
                className={`flex h-full min-h-11 w-full flex-col items-start overflow-hidden border px-3 py-2 text-start transition-colors duration-200 hover:border-(--accent) ${hot ? 'border-gold-bright bg-gold/10' : 'border-(--line)'}`}
                data-testid="top-event"
                data-id={e.id}
                data-nearest={hot ? 'true' : 'false'}
                aria-current={hot ? 'true' : undefined}
              >
                {/* On the highlighted card (gold at 10%) muted text is under 4.5:1: full colour. */}
                <span className={`t-caption ${hot ? 'text-(--fg)' : 'text-(--fg-muted)'}`}>
                  <bdi>{formatTime(when as TimePoint, locale, { hijri })}</bdi>
                </span>
                <span
                  className={`t-body-sm line-clamp-3 font-semibold ${hot ? 'text-gold-bright' : 'text-(--fg)'}`}
                >
                  {e.title[locale]}
                </span>
                <span className={`t-caption mt-auto ${hot ? 'text-(--fg)' : 'text-(--fg-muted)'}`}>
                  {tc(`categories.${e.category}`)}
                </span>
              </button>
            </m.li>
          );
        })}
      </AnimatePresence>
    </ol>
  );
});
