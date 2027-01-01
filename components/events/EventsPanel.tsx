'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { ChevronIcon } from '@/components/ui/icons';
import { dirFor, type Locale } from '@/i18n/routing';
import { useAllChronicleData } from '@/lib/chronicle/useChronicleData';
import type { AtlasEvent, EventTopic } from '@/lib/data/schema';
import { eventRegions, eventTopics } from '@/lib/data/vocab';
import { CONTINENT_COLORS, EVENT_TOPIC_COLORS, colors } from '@/lib/design/tokens';
import {
  calendarSpan,
  centuryBounds,
  FIRST_CENTURY,
  inCentury,
  LAST_CENTURY,
  stepCentury,
  type Century,
} from '@/lib/events/century';
import { eventTraditions, type Tradition } from '@/lib/events/traditions';
import type { CenturyEvents } from '@/lib/events/types';
import { loadCentury, useCurrentCentury } from '@/lib/events/useCenturyEvents';
import { formatNumber } from '@/lib/i18n/text';
import { useAtlas } from '@/lib/store/provider';
import { formatRange, formatTime } from '@/lib/time/format';
import { useOpenEvent } from './useOpenEvent';

type Region = (typeof eventRegions)[number];
type TraditionFilter = 'all' | Tradition | 'both';

/**
 * The events of one century under the timeline: header with the century and previous/next
 * buttons (they change what the panel lists, not the moment shown), filters (region, topic,
 * source tradition) and a grid of cards sorted by date, the century's top ten marked.
 * Follows the moment's century when time moves into another one. A card opens the event
 * (one selection model: Chronicle, map, Back).
 */
export function EventsPanel() {
  const t = useTranslations('eventsPanel');
  const tt = useTranslations('events.topics');
  const tc = useTranslations('timeline.continents');
  const locale = useLocale() as Locale;
  const current = useCurrentCentury();
  const [century, setCentury] = useState<Century | null>(current);
  useEffect(() => {
    if (current !== null) setCentury(current);
  }, [current]);
  const [pack, setPack] = useState<CenturyEvents | null>(null);
  useEffect(() => {
    if (century === null) return;
    let live = true;
    setPack(null);
    loadCentury(century)
      .then((p) => live && setPack(p))
      .catch(() => live && setPack({ century, events: [], sources: [] }));
    return () => {
      live = false;
    };
  }, [century]);
  const bundle = useAllChronicleData();
  const hijriFocus = useAtlas((s) => s.focus === 'islam');
  const open = useOpenEvent();
  const [region, setRegion] = useState<Region | 'all'>('all');
  const [topic, setTopic] = useState<EventTopic | 'all'>('all');
  const [tradition, setTradition] = useState<TraditionFilter>('all');

  const events = useMemo(() => {
    if (century === null || !pack) return null;
    const byId = new Map<string, AtlasEvent>();
    for (const e of bundle?.events ?? []) {
      const s = calendarSpan(e.when);
      if (s && inCentury(century, s[0], s[1])) byId.set(e.id, e);
    }
    for (const e of pack.events) byId.set(e.id, e);
    return [...byId.values()].sort(
      (a, b) => (calendarSpan(a.when)?.[0] ?? 0) - (calendarSpan(b.when)?.[0] ?? 0),
    );
  }, [century, pack, bundle]);
  const traditionOf = useMemo(() => eventTraditions(pack?.sources ?? []), [pack]);

  // One tab stop for the grid (up to 70 cards a century): arrows move between cards (←/→
  // mirrored in RTL, ↑/↓ by a row of the grid as laid out: 2, 3 or 6 columns), Home/End.
  const onGridKey = (ev: KeyboardEvent<HTMLUListElement>) => {
    const cards = [...ev.currentTarget.querySelectorAll<HTMLButtonElement>('[data-event]')];
    const i = cards.indexOf(ev.target as HTMLButtonElement);
    if (i < 0) return;
    const cols = Math.max(
      1,
      getComputedStyle(ev.currentTarget).gridTemplateColumns.split(' ').filter(Boolean).length,
    );
    const rtl = dirFor(locale) === 'rtl';
    const step: Record<string, number> = {
      [rtl ? 'ArrowLeft' : 'ArrowRight']: 1,
      [rtl ? 'ArrowRight' : 'ArrowLeft']: -1,
      ArrowDown: cols,
      ArrowUp: -cols,
    };
    const to =
      ev.key === 'Home'
        ? 0
        : ev.key === 'End'
          ? cards.length - 1
          : ev.key in step
            ? Math.min(cards.length - 1, Math.max(0, i + step[ev.key]!))
            : null;
    if (to === null) return;
    ev.preventDefault();
    cards[to]?.focus();
  };
  // Roving focus: the card focused last is the one Tab returns to.
  const onGridFocus = (ev: FocusEvent<HTMLUListElement>) => {
    const target = ev.target as HTMLElement;
    if (!target.matches('[data-event]')) return;
    for (const b of ev.currentTarget.querySelectorAll<HTMLElement>('[data-event]'))
      b.tabIndex = b === target ? 0 : -1;
  };

  const shown = (events ?? []).filter((e) => {
    if (region !== 'all' && !e.regions.includes(region)) return false;
    if (topic !== 'all' && e.topic !== topic) return false;
    if (tradition !== 'all') {
      const has = traditionOf(e);
      if (tradition === 'both' ? !(has.has('islamic') && has.has('western')) : !has.has(tradition))
        return false;
    }
    return true;
  });

  if (century === null) return null; // deep time: the deep-time scale shows its own events
  const [a, z] = centuryBounds(century);
  const label = t(century > 0 ? 'centuryCe' : 'centuryBce', {
    n: Math.abs(century),
    nText: formatNumber(Math.abs(century), locale),
  });
  const range = formatRange({ kind: 'year', year: a }, { kind: 'year', year: z }, locale);
  const picture = (id: string) =>
    bundle?.images.find((i) => i.subject.kind === 'event' && i.subject.id === id) ?? null;

  const select = (
    name: string,
    value: string,
    onChange: (v: string) => void,
    options: [string, string][],
    testId: string,
  ) => (
    <label className="t-caption flex min-h-11 items-center gap-2 text-(--fg-muted)">
      {name}
      <select
        className="t-body-sm min-h-11 border border-(--control-line) bg-panel px-2 text-(--fg)"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        data-testid={testId}
      >
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <section
      aria-labelledby="events-panel-title"
      className="surface-dark mx-4 mb-3 border border-(--line) px-4 py-3"
      data-testid="events-panel"
      data-century={century}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="grid size-11 place-items-center border border-(--control-line) text-(--fg) hover:text-(--accent-strong) disabled:opacity-40"
            aria-label={t('previous')}
            disabled={century <= FIRST_CENTURY}
            onClick={() => setCentury(stepCentury(century, -1))}
            data-testid="events-panel-previous"
          >
            <ChevronIcon to="start" />
          </button>
          <h2 id="events-panel-title" className="t-label text-(--accent)">
            <span data-testid="events-panel-century">{label}</span>{' '}
            <span className="t-caption text-(--fg-muted)">
              <bdi>{range}</bdi>
            </span>
          </h2>
          <button
            type="button"
            className="grid size-11 place-items-center border border-(--control-line) text-(--fg) hover:text-(--accent-strong) disabled:opacity-40"
            aria-label={t('next')}
            disabled={century >= LAST_CENTURY}
            onClick={() => setCentury(stepCentury(century, 1))}
            data-testid="events-panel-next"
          >
            <ChevronIcon to="end" />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-x-4">
          {select(
            t('region'),
            region,
            (v) => setRegion(v as Region | 'all'),
            [
              ['all', t('all')],
              ...eventRegions.map((r): [string, string] => [r, r === 'world' ? t('world') : tc(r)]),
            ],
            'events-filter-region',
          )}
          {select(
            t('topic'),
            topic,
            (v) => setTopic(v as EventTopic | 'all'),
            [['all', t('all')], ...eventTopics.map((k): [string, string] => [k, tt(k)])],
            'events-filter-topic',
          )}
          {select(
            t('tradition'),
            tradition,
            (v) => setTradition(v as TraditionFilter),
            [
              ['all', t('all')],
              ['islamic', t('islamic')],
              ['western', t('western')],
              ['both', t('both')],
            ],
            'events-filter-tradition',
          )}
        </div>
      </div>

      <p className="sr-only" role="status">
        {events ? t('count', { n: shown.length, nText: formatNumber(shown.length, locale) }) : ''}
      </p>
      {!events ? (
        <p className="t-body-sm mt-3 text-(--fg-muted)">{t('loading')}</p>
      ) : !shown.length ? (
        <p className="t-body-sm mt-3 text-(--fg-muted)" data-testid="events-panel-empty">
          {events.length ? t('noneFiltered') : t('none')}
        </p>
      ) : (
        <ul
          className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6"
          data-testid="events-panel-grid"
          onKeyDown={onGridKey}
          onFocus={onGridFocus}
        >
          {shown.map((e, i) => {
            const span = calendarSpan(e.when)!;
            // Hijri where relevant: Islamic focus, or an Islamic-era event (tag islam).
            const hijri = hijriFocus || (span[0] >= 622 && e.tags.includes('islam'));
            const when =
              span[0] === span[1]
                ? formatTime({ kind: 'year', year: span[0] }, locale, { hijri })
                : formatRange(
                    { kind: 'year', year: span[0] },
                    { kind: 'year', year: span[1] },
                    locale,
                    { hijri },
                  );
            const img = picture(e.id);
            const place = e.place?.name ? (e.place.name[locale] ?? e.place.name.en) : null;
            const topicColor = e.topic ? EVENT_TOPIC_COLORS[e.topic] : colors.bronze;
            return (
              <li key={e.id}>
                <button
                  type="button"
                  className="flex h-full w-full flex-col gap-1 border border-(--line) p-2 text-start hover:border-(--accent)"
                  tabIndex={i === 0 ? 0 : -1}
                  onClick={() => open(e, 'panel')}
                  data-event={e.id}
                  data-tier={e.tier ?? undefined}
                >
                  {img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={img.thumb_url}
                      alt=""
                      width={160}
                      height={90}
                      loading="lazy"
                      className="aspect-video w-full object-cover"
                    />
                  ) : null}
                  <span className="t-caption text-(--fg-muted)">
                    <bdi>{when}</bdi>
                    {e.tier === 1 ? (
                      <span
                        className="ms-1 text-(--accent-strong)"
                        data-top-ten
                        title={t('topTen')}
                      >
                        · {t('topTenShort')}
                      </span>
                    ) : null}
                  </span>
                  <span
                    className="t-body-sm text-(--fg)"
                    lang={locale === 'ar' && !e.title.ar ? 'en' : undefined}
                  >
                    {e.title[locale] ?? e.title.en}
                  </span>
                  {place ? <span className="t-caption text-(--fg-muted)">{place}</span> : null}
                  <span className="mt-auto flex flex-wrap gap-1">
                    {e.topic ? (
                      <span
                        className="t-caption border px-1"
                        style={{ borderColor: topicColor, color: 'var(--fg)' }}
                        data-topic={e.topic}
                      >
                        {tt(e.topic)}
                      </span>
                    ) : null}
                    {e.regions
                      .filter((r): r is keyof typeof CONTINENT_COLORS => r !== 'world')
                      .slice(0, 1)
                      .map((r) => (
                        <span
                          key={r}
                          className="t-caption flex items-center gap-1 text-(--fg-muted)"
                        >
                          <span
                            aria-hidden="true"
                            className="inline-block size-2 rounded-full"
                            style={{ backgroundColor: CONTINENT_COLORS[r] }}
                          />
                          {tc(r)}
                        </span>
                      ))}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
