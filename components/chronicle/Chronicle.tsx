'use client';

import { EventDetails } from './EventDetails';
import { neverPictured } from '@/lib/figures/imagePolicy';
import { AnimatePresence, LayoutGroup, MotionConfig, m } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import type { Locale } from '@/i18n/routing';
import {
  reigningAt,
  selectChronicle,
  selectionKey,
  type ChronicleBundle,
  type ChronicleSelection,
  type SourceRef,
} from '@/lib/chronicle/select';
import { useChronicleData } from '@/lib/chronicle/useChronicleData';
import { CivilizationDetails } from './CivilizationDetails';
import { aliveAt } from '@/lib/figures/keyFigures';
import { useMapMeta } from '@/lib/map/useMapMeta';
import { DURATION, EASE } from '@/lib/motion';
import { useAtlas } from '@/lib/store/provider';
import { formatTime } from '@/lib/time/format';
import { PRESENT_YEAR, ZONE_BOUNDARY_YEARS_AGO, type TimePoint } from '@/lib/time/types';
import { formatNumber } from '@/lib/i18n/text';
import {
  CardSkeleton,
  DocumentCard,
  EventCard,
  FigureCard,
  FigureProfile,
  ImageCard,
  SelectionCard,
} from './cards';
import type { Figure } from '@/lib/data/schema';
import { isEventLike, isPerson, type SelectionFrom } from '@/lib/store/selection';
import { ChevronIcon } from '@/components/ui/icons';

const TABS = ['overview', 'documents', 'images', 'people'] as const;
type Tab = (typeof TABS)[number];

/** Changes closer together than this count as playback (scrubbing, keys held, play). */
const BURST_MS = 300;
/**
 * After playback settles, a new burst this soon keeps the settled content instead of going
 * back to skeletons (a stalled frame can split one burst in two; no skeleton flicker).
 */
const REENTER_MS = 800;

/**
 * The moment the sidebar shows. A single change (a click, one key press) shows at once; during
 * playback the content holds still and, once it no longer matches the moment, gives way to
 * skeletons until the timeline has been still for BURST_MS. Skeletons never toggle mid-burst.
 */
function useSettledSelection(
  compute: (t: TimePoint) => ChronicleSelection | null,
  time: TimePoint,
) {
  const [shown, setShown] = useState(() => ({ time, sel: compute(time) }));
  const [stale, setStale] = useState(false);
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const last = useRef(0);
  const settledAt = useRef(-Infinity);
  const timer = useRef(0);
  const computeRef = useRef(compute);
  computeRef.current = compute;

  useEffect(() => {
    const now = performance.now();
    const burst = now - last.current < BURST_MS;
    last.current = now;
    window.clearTimeout(timer.current);
    const settle = () => {
      setShown({ time, sel: computeRef.current(time) });
      setStale(false);
    };
    if (!burst) {
      settle();
      return;
    }
    const next = computeRef.current(time);
    const cur = shownRef.current.sel;
    const changed = !next || !cur || selectionKey(next) !== selectionKey(cur);
    if (changed && now - settledAt.current >= REENTER_MS) setStale(true);
    timer.current = window.setTimeout(() => {
      settledAt.current = performance.now();
      settle();
    }, BURST_MS);
    return () => window.clearTimeout(timer.current);
  }, [time]);

  // New data (first load) or a new focus/selection applies at once.
  useEffect(() => {
    setShown((s) => ({ time: s.time, sel: compute(s.time) }));
  }, [compute]);

  return { ...shown, stale };
}

function Empty({ children }: { children: ReactNode }) {
  const tRoot = useTranslations();
  return (
    <p className="t-body-sm text-(--fg-muted)">
      {tRoot('noData')} {children}
    </p>
  );
}

/**
 * The Chronicle sidebar: Overview | Documents | Images | People for the selected moment.
 * This wrapper follows the timeline; the view below re-renders only when what it shows
 * changes (not on every frame of playback).
 */
export function Chronicle({ overviewExtra }: { overviewExtra?: ReactNode }) {
  const data = useChronicleData();
  const time = useAtlas((s) => s.time);
  const focus = useAtlas((s) => s.focus);
  const polity = useAtlas((s) => s.polity);
  const compute = useMemo(
    () => (t: TimePoint) => (data ? selectChronicle(data, t, { focus, polity }) : null),
    [data, focus, polity],
  );
  const { time: shownTime, sel, stale } = useSettledSelection(compute, time);
  return (
    <ChronicleView
      overviewExtra={overviewExtra}
      data={data}
      sel={sel}
      stale={stale}
      shownTime={shownTime}
    />
  );
}

const ChronicleView = memo(function ChronicleView({
  overviewExtra,
  data,
  sel,
  stale,
  shownTime,
}: {
  overviewExtra?: ReactNode;
  data: ChronicleBundle | null;
  sel: ChronicleSelection | null;
  stale: boolean;
  shownTime: TimePoint;
}) {
  const locale = useLocale() as Locale;
  const t = useTranslations('chronicle');
  const meta = useMapMeta();
  // Everything below follows the one selection (lib/store/selection.ts): the last click
  // anywhere. The tab is the viewer's choice only until the next selection.
  const selected = useAtlas((s) => s.selected);
  const selSeq = useAtlas((s) => s.selSeq);
  const select = useAtlas((s) => s.select);
  const back = useAtlas((s) => s.back);
  const currentPolity = useAtlas((s) => s.polity);
  const canGoBack = useAtlas((s) => s.history.length > 0);
  const [tabPick, setTabPick] = useState<{ seq: number; tab: Tab } | null>(null);
  const defaultTab: Tab = isPerson(selected) ? 'people' : 'overview';
  const tab = tabPick && tabPick.seq === selSeq ? tabPick.tab : defaultTab;
  const setTab = (next: Tab) => setTabPick({ seq: selSeq, tab: next });
  const profile = isPerson(selected) ? selected!.id : null;
  const openEvent = isEventLike(selected) ? selected!.id : null;
  const openPerson = (f: Figure, from: SelectionFrom) =>
    select(f.kind === 'prophet' ? 'prophet' : 'figure', f.id, { from, polity: currentPolity });
  // Focus moves to an opened event's title (not in story mode).
  const focusEvent = useRef(false);
  useEffect(() => {
    focusEvent.current = isEventLike(selected) && selected!.focus !== false;
  }, [selected]);
  // Focus moves to the opened event's title once it is on screen (once per request).
  useEffect(() => {
    if (!focusEvent.current) return;
    const el = document.getElementById('event-detail-title');
    if (el) {
      el.focus();
      focusEvent.current = false;
    }
  });
  const tabRefs = useRef<Record<Tab, HTMLButtonElement | null>>({
    overview: null,
    documents: null,
    images: null,
    people: null,
  });

  const sources = useMemo(
    () => new Map<string, SourceRef>((data?.sources ?? []).map((s) => [s.id, s])),
    [data],
  );
  const figuresById = useMemo(() => new Map((data?.figures ?? []).map((f) => [f.id, f])), [data]);
  const eventsById = useMemo(() => new Map((data?.events ?? []).map((e) => [e.id, e])), [data]);
  const imagesById = useMemo(() => new Map((data?.images ?? []).map((i) => [i.id, i])), [data]);
  const polityName = (id: string) => {
    const p = meta?.polities[id];
    return p ? ((locale === 'ar' ? p[1] : null) ?? p[0]) : id;
  };

  // A profile closes when its person is no longer alive (or reigning) at the moment shown.
  // (Focus does not close it: the panel may open someone outside the focus.) Prophets with no
  // life dates (traditional range or order only) are never "alive" at a year: theirs stays
  // open until Back.
  const candidate = profile ? figuresById.get(profile) : undefined;
  const undatedProphet = candidate?.kind === 'prophet' && !candidate.born && !candidate.died;
  const profileFigure =
    candidate &&
    (undatedProphet || sel?.figures.some((f) => f.id === profile) || aliveAt(candidate, shownTime))
      ? candidate
      : undefined;
  useEffect(() => {
    if (profileFigure) document.getElementById('figure-profile-name')?.focus();
  }, [profileFigure]);

  const counts: Record<Tab, number | null> = {
    overview: null,
    documents: sel?.documents.length ?? 0,
    images: sel?.images.length ?? 0,
    people: sel?.figures.length ?? 0,
  };

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = TABS.indexOf(tab);
    const forward = locale === 'ar' ? 'ArrowLeft' : 'ArrowRight';
    const back = locale === 'ar' ? 'ArrowRight' : 'ArrowLeft';
    const next =
      e.key === forward
        ? TABS[(i + 1) % TABS.length]
        : e.key === back
          ? TABS[(i - 1 + TABS.length) % TABS.length]
          : e.key === 'Home'
            ? TABS[0]
            : e.key === 'End'
              ? TABS[TABS.length - 1]
              : null;
    if (!next) return;
    e.preventDefault();
    setTab(next);
    tabRefs.current[next]?.focus();
  };

  const half = sel ? sel.window : null;
  const windowText = (ago: number): string => {
    if (ago > ZONE_BOUNDARY_YEARS_AGO) return formatTime({ kind: 'ago', yearsAgo: ago }, locale);
    const astro = PRESENT_YEAR - ago;
    return formatTime({ kind: 'year', year: astro <= 0 ? astro - 1 : astro }, locale);
  };

  const skeletons = (n: number) => (
    <div className="flex flex-col gap-3" role="status" aria-label={t('updating')}>
      {Array.from({ length: n }, (_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  );

  let body: ReactNode;
  if (!data || !sel) body = data === null ? skeletons(2) : null;
  else if (stale) body = skeletons(tab === 'people' ? 4 : 2);
  else if (tab === 'overview') {
    const rulers = sel.figures.filter((f) => reigningAt(f, shownTime));
    const opened = openEvent ? eventsById.get(openEvent) : undefined;
    // Pictures of events (deep-time markers), never of prophets or companions (select.ts).
    const pictureOf = (id: string) => {
      // None when a prophet or companion takes part: no picture may stand for them.
      const ev = eventsById.get(id);
      const withProphet = ev?.figure_ids.some((fid) => {
        const f = data.figures.find((x) => x.id === fid);
        return f ? neverPictured(f) : false;
      });
      if (withProphet) return null;
      return data.images.find((i) => i.subject.kind === 'event' && i.subject.id === id) ?? null;
    };
    body = (
      <div className="flex flex-col gap-4">
        {opened ? (
          <section aria-labelledby="event-detail-title" className="flex flex-col gap-2">
            <button
              type="button"
              data-testid="chronicle-back"
              onClick={() => {
                back();
                requestAnimationFrame(() =>
                  (
                    document.querySelector(
                      `[data-testid="top-event"][data-id="${opened.id}"]`,
                    ) as HTMLButtonElement | null
                  )?.focus(),
                );
              }}
              className="t-label inline-flex min-h-11 items-center gap-1.5 self-start border border-(--control-line) px-3 hover:text-(--accent)"
            >
              <ChevronIcon to="start" />
              {t('backToOverview')}
            </button>
            <EventCard
              event={opened}
              sources={sources}
              locale={locale}
              detail
              picture={pictureOf(opened.id)}
            />
            {data ? (
              <EventDetails
                event={opened}
                data={data}
                sources={sources}
                locale={locale}
                onOpenPerson={(f) => openPerson(f, 'list')}
              />
            ) : null}
          </section>
        ) : null}
        {selected?.detail ? (
          <div className="flex flex-col gap-2">
            {canGoBack ? (
              <button
                type="button"
                onClick={back}
                data-testid="chronicle-back"
                className="t-label inline-flex min-h-11 items-center gap-1.5 self-start border border-(--control-line) px-3 hover:text-(--accent)"
              >
                <ChevronIcon to="start" />
                {t('backPrevious')}
              </button>
            ) : null}
            <SelectionCard detail={selected.detail} locale={locale} />
            {selected.kind === 'civilization' && data
              ? (() => {
                  const civ = data.civilizations?.find((c) => c.id === selected.id);
                  return civ ? (
                    <CivilizationDetails
                      civ={civ}
                      data={data}
                      sources={sources}
                      locale={locale}
                      onOpenPerson={(f) => openPerson(f, 'list')}
                    />
                  ) : null;
                })()
              : null}
          </div>
        ) : null}
        {overviewExtra}
        <section aria-labelledby="chronicle-events">
          <h3 id="chronicle-events" className="t-label text-(--fg-muted)">
            {t('eventsTitle')}
          </h3>
          {half ? (
            <p className="t-caption text-(--fg-muted)" data-testid="chronicle-window">
              {t('window', {
                from: windowText(half[0]),
                to: windowText(half[1]),
              })}
            </p>
          ) : null}
          {sel.events.length ? (
            <div className="mt-2 flex flex-col gap-3">
              {sel.events.slice(0, 5).map((e) => (
                <EventCard key={e.id} event={e} sources={sources} locale={locale} />
              ))}
            </div>
          ) : (
            <Empty>{t('noEvents')}</Empty>
          )}
        </section>
        {rulers.length ? (
          <section aria-labelledby="chronicle-rulers">
            <h3 id="chronicle-rulers" className="t-label text-(--fg-muted)">
              {t('rulersTitle')}
            </h3>
            <ul className="mt-2 flex flex-col gap-2">
              {rulers.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    className="t-body-sm min-h-11 text-start underline-offset-2 hover:text-(--accent) hover:underline"
                    onClick={() => openPerson(f, 'list')}
                  >
                    {locale === 'ar' ? f.name.ar : f.name.en}
                    {f.reigns
                      .filter((r) => reigningAt({ ...f, reigns: [r] }, shownTime))
                      .map((r) => ` · ${polityName(r.polity_id)}`)
                      .join('')}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    );
  } else if (tab === 'documents')
    body = sel.documents.length ? (
      <div className="flex flex-col gap-3">
        {sel.documents.map((d) => (
          <DocumentCard
            key={d.id}
            doc={d}
            author={d.author_figure_id ? (figuresById.get(d.author_figure_id) ?? null) : null}
            sources={sources}
            locale={locale}
          />
        ))}
      </div>
    ) : (
      <Empty>{t('noDocuments')}</Empty>
    );
  else if (tab === 'images')
    body = sel.images.length ? (
      <div className="flex flex-col gap-4">
        {sel.images.map((i) => (
          <ImageCard key={i.id} image={i} locale={locale} />
        ))}
      </div>
    ) : (
      <Empty>{t('noImages')}</Empty>
    );
  else
    body = (
      <AnimatePresence mode="popLayout" initial={false}>
        {profileFigure ? (
          <FigureProfile
            key="profile"
            figure={profileFigure}
            image={profileFigure.image_id ? (imagesById.get(profileFigure.image_id) ?? null) : null}
            polityName={polityName}
            sources={sources}
            locale={locale}
            quranRefs={
              data?.sacred?.find((e) => e.figure_id === profileFigure.id)?.quran_refs ?? []
            }
            figureName={(id) => data?.figures.find((f) => f.id === id)?.name[locale] ?? id}
            onBack={() => {
              const from = selected?.from;
              back();
              // Opened from the People list: Back returns to that list (back() bumps selSeq once).
              if (from === 'list') setTabPick({ seq: selSeq + 1, tab: 'people' });
              const target =
                from === 'panel'
                  ? `[data-key-figure="${profileFigure.id}"]`
                  : `[data-figure="${profileFigure.id}"]`;
              requestAnimationFrame(() =>
                (document.querySelector(target) as HTMLButtonElement | null)?.focus(),
              );
            }}
          />
        ) : sel.figures.length ? (
          <m.ul key="list" className="flex flex-col gap-3">
            {sel.figures.map((f) => (
              <FigureCard
                key={f.id}
                figure={f}
                reigning={reigningAt(f, shownTime)}
                locale={locale}
                onOpen={() => openPerson(f, 'list')}
              />
            ))}
          </m.ul>
        ) : (
          <Empty key="empty">{t('noPeople')}</Empty>
        )}
      </AnimatePresence>
    );

  return (
    <MotionConfig reducedMotion="user" transition={{ duration: DURATION.base / 1000, ease: EASE }}>
      <LayoutGroup id="chronicle">
        <div className="mt-4" data-testid="chronicle" data-stale={stale ? 'true' : 'false'}>
          <div
            role="tablist"
            aria-label={t('tabsLabel')}
            className="flex justify-between gap-1 border-b border-(--line)"
          >
            {TABS.map((k) => (
              <button
                key={k}
                ref={(el) => {
                  tabRefs.current[k] = el;
                }}
                type="button"
                role="tab"
                id={`chronicle-tab-${k}`}
                aria-selected={tab === k}
                aria-controls="chronicle-panel"
                tabIndex={tab === k ? 0 : -1}
                onKeyDown={onTabKey}
                onClick={() => setTab(k)}
                className={`t-body-sm relative min-h-11 px-1.5 whitespace-nowrap ${tab === k ? 'text-(--fg)' : 'text-(--fg-muted) hover:text-(--fg)'}`}
              >
                {t(`tabs.${k}`)}
                {counts[k] !== null && data ? (
                  <span className="ms-1 text-(--fg-muted)" aria-hidden="true">
                    {formatNumber(counts[k], locale)}
                  </span>
                ) : null}
                {tab === k ? (
                  <m.span
                    layoutId="chronicle-tab-indicator"
                    className="absolute inset-x-0 -bottom-px h-0.5 bg-(--accent)"
                  />
                ) : null}
              </button>
            ))}
          </div>
          <div
            id="chronicle-panel"
            role="tabpanel"
            aria-labelledby={`chronicle-tab-${tab}`}
            aria-busy={stale || !data}
            className="pt-4"
          >
            {body}
          </div>
        </div>
      </LayoutGroup>
    </MotionConfig>
  );
});
