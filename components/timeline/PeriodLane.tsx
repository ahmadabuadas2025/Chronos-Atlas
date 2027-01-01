'use client';

import { MIN_YEAR, PRESENT_YEAR, type TimePoint } from '@/lib/time/types';
import { useTranslations } from 'next-intl';
import { memo, useMemo } from 'react';
import type { Locale } from '@/i18n/routing';
import { formatNumber } from '@/lib/i18n/text';
import { useCountry } from '@/lib/country/context';
import { colors } from '@/lib/design/tokens';
import { packPeriods } from '@/lib/country/periodRows';
import { useMapMeta } from '@/lib/map/useMapMeta';
import { useAtlasStoreApi } from '@/lib/store/provider';
import type { SelectionKind } from '@/lib/store/selection';
import type { Certainty } from '@/lib/design/labels';
import { formatTime } from '@/lib/time/format';
import { toPosition } from '@/lib/time/scale';
import { toViewFraction, type View } from '@/lib/time/view';
import { hitGroups } from '@/lib/time/hitGroups';
import { LANE_ROW } from './FigureLane';
import { LaneGroup } from './LaneGroup';

export const PERIOD_ROWS = 3;
/** Islamic focus era lane: at most four bands overlap (about 1180: Abbasid, al-Andalus, Seljuk, Ayyubid). */
export const ERA_ROWS = 4;

/** One band of a band lane. `color` is a CSS colour. */
export interface LaneBand {
  id: string;
  start: number;
  /** When the source gives the start as a range: its latest year (`start` is the earliest). */
  startLatest?: number;
  end: number;
  /** When the source gives the end as a range: its earliest year (`end` is the latest). */
  endEarliest?: number;
  /** Continues to the present (shown as "to today"). */
  continuing?: boolean;
  name: { en: string; ar: string | null };
  color: string;
  /** Civilizations lane: cultures and periods are drawn thin and hatched, states solid. */
  form?: 'culture' | 'state' | 'empire' | 'period';
  /** Shown in the tooltip and read with the name (e.g. the Ayyubids' Hama branch). */
  note?: { en: string; ar: string | null };
  /** Choosing the band also selects this (lib/store/selection.ts); else it only moves time. */
  select?: {
    kind: SelectionKind;
    id: string;
    polity?: string | null;
    certainty?: Certainty;
    /** Polities outlined with it on the map, the camera fitted to them (civilizations). */
    linked?: string[];
  };
}
const MARK_TOP = 17;
const LABEL_PAD = 4;
/** A calendar year as a moment; before 5000 BCE as years ago (early cultures reach 10,500 BCE). */
const timeOf = (y: number): TimePoint =>
  y < MIN_YEAR ? { kind: 'ago', yearsAgo: PRESENT_YEAR - y - 1 } : { kind: 'year', year: y };
const yearPos = (y: number) => toPosition(timeOf(y));

interface LaneProps {
  view: View;
  width: number;
  locale: Locale;
  measure: (text: string) => number;
  /** Zoom the timeline to [from, to] (positions 0..1): used by grouped narrow bands. */
  onZoomTo?: (from: number, to: number) => void;
}

/**
 * Country view: the country's ruling periods on the timeline's own scale, one band per period
 * in the polity's colour (see BandLane).
 */
export const PeriodLane = memo(function PeriodLane(props: LaneProps) {
  const t = useTranslations('country');
  const country = useCountry();
  const meta = useMapMeta();
  const bands = useMemo(
    () =>
      (country?.periods ?? []).map((p) => ({
        id: p.id,
        start: p.start,
        end: p.end,
        name: p.name,
        ...(p.polity ? { select: { kind: 'polity' as const, id: p.polity } } : {}),
        color: p.polity ? colors[meta?.polities[p.polity]?.[2] ?? 'bronze'] : colors.bronze,
      })),
    [country, meta],
  );
  if (!country) return null;
  return (
    <BandLane
      {...props}
      bands={bands}
      maxRows={PERIOD_ROWS}
      testId="lane-periods"
      label={t('periods')}
      empty={t('noPeriods')}
    />
  );
});

/**
 * Bands on the timeline's own scale (a country's ruling periods, the Islamic focus eras).
 * Overlapping bands sit on parallel rows (at most `maxRows`; beyond that a "+N" group,
 * lib/country/periodRows.ts). A label shows only where it fits before the next band on its
 * row, so labels never overlap; a band without one stays focusable and named. Choosing one
 * moves time to its start.
 */
export const BandLane = memo(function BandLane({
  view,
  width,
  locale,
  measure,
  bands,
  maxRows,
  testId,
  label,
  empty,
  handover = false,
  highlight,
  onZoomTo,
}: LaneProps & {
  /** Band ids drawn highlighted (the polity hovered or selected on the map belongs to them). */
  highlight?: ReadonlySet<string>;
  bands: readonly LaneBand[];
  maxRows: number;
  /** Bands written as handovers (one ends the year the next starts) may share a row. */
  handover?: boolean;
  testId: string;
  label: string;
  empty: string;
}) {
  const t = useTranslations('country');
  const tRoot = useTranslations();
  const store = useAtlasStoreApi();

  const rows = useMemo(() => packPeriods(bands, maxRows, handover), [bands, maxRows, handover]);
  const placed = useMemo(() => {
    if (width <= 0) return [];
    const xs = rows.flatMap((it) => {
      const a = toViewFraction(view, yearPos(it.start)) * width;
      const z = toViewFraction(view, yearPos(it.end)) * width;
      if (z < 0 || a > width) return [];
      const m0 = Math.max(0, a);
      const m1 = Math.min(width, Math.max(z, a + 3));
      const text =
        it.kind === 'more'
          ? t('more', { count: formatNumber(it.periods.length, locale) })
          : ((locale === 'ar' ? it.period.name.ar : null) ?? it.period.name.en);
      // The uncertain start (a published range) ends at u; drawn striped from m0 to u.
      const late = it.kind === 'more' ? undefined : it.period.startLatest;
      const u =
        late === undefined
          ? m0
          : Math.min(m1, Math.max(m0, toViewFraction(view, yearPos(late)) * width));
      // The uncertain end (a published range) starts at v; drawn striped from v to m1.
      const early = it.kind === 'more' ? undefined : it.period.endEarliest;
      const v =
        early === undefined
          ? m1
          : Math.max(u, Math.min(m1, toViewFraction(view, yearPos(early)) * width));
      return [{ it, text, m0, m1, u, v, lw: Math.ceil(measure(text)) + LABEL_PAD }];
    });
    // A label starts at its band and shows only if it ends before the next band on its row.
    const labelled = xs.map((x, k) => {
      const next = xs.slice(k + 1).find((y) => y.it.row === x.it.row);
      const limit = Math.min(width, next ? next.m0 : width);
      const label = x.m0 + x.lw <= limit;
      return { ...x, label, row: x.it.row, x0: x.m0, x1: Math.max(x.m1, label ? x.m0 + x.lw : 0) };
    });
    // Every button at least 24px wide; narrow neighbours share a group button.
    return hitGroups(labelled, width);
  }, [rows, view, width, measure, locale, t]);

  return (
    <div className="relative h-full" data-testid={testId}>
      {!placed.length && empty ? (
        <p className="t-caption absolute start-1 top-1 text-(--fg-muted)">
          {tRoot('noData')} {empty}
        </p>
      ) : null}
      <ul className="relative h-full overflow-hidden" aria-label={label}>
        {placed.map((unit) => {
          if (unit.items.length > 1)
            return (
              <LaneGroup
                key={`group-${unit.items.map((x) => (x.it.kind === 'more' ? `more-${x.it.start}` : x.it.period.id)).join('-')}`}
                unit={{
                  ...unit,
                  items: unit.items.map((x) => ({
                    ...x,
                    id: x.it.kind === 'more' ? `more-${x.it.start}` : x.it.period.id,
                    color: x.it.kind === 'more' ? colors.bronze : x.it.period.color,
                    name: `${x.text} (${formatTime(timeOf(x.it.start), locale)} – ${formatTime(timeOf(x.it.end), locale)})`,
                    p0: yearPos(x.it.start),
                    p1: yearPos(x.it.end),
                    count: x.it.kind === 'more' ? x.it.periods.length : 1,
                  })),
                }}
                rowHeight={LANE_ROW}
                markTop={MARK_TOP}
                locale={locale}
                onZoomTo={onZoomTo}
              />
            );
          const x = unit.items[0]!;
          const { it } = x;
          const range = (a: number, b: number) =>
            `${formatTime(timeOf(a), locale)} – ${formatTime(timeOf(b), locale)}`;
          const late = it.kind === 'more' ? undefined : it.period.startLatest;
          const endEarly = it.kind === 'more' ? undefined : it.period.endEarliest;
          const fmt = (y: number) => formatTime(timeOf(y), locale);
          const endText =
            it.kind !== 'more' && it.period.continuing
              ? t('today')
              : endEarly === undefined
                ? fmt(it.end)
                : t('yearRange', { early: fmt(endEarly), late: fmt(it.end) });
          const span =
            late === undefined
              ? `${fmt(it.start)} – ${endText}`
              : t('startRange', { early: fmt(it.start), late: fmt(late), end: endText });
          const more = it.kind === 'more';
          const name = more
            ? t('moreLabel', {
                count: formatNumber(it.periods.length, locale),
                names: it.periods
                  .map(
                    (p) =>
                      `${(locale === 'ar' ? p.name.ar : null) ?? p.name.en} (${range(p.start, p.end)})`,
                  )
                  .join('; '),
              })
            : `${x.text}, ${span}${
                it.period.note
                  ? `. ${(locale === 'ar' ? it.period.note.ar : null) ?? it.period.note.en}`
                  : ''
              }`;
          const color = more ? colors.bronze : it.period.color;
          const off = x.m0 - unit.x0;
          const key = more ? `more-${it.start}` : it.period.id;
          const lit = !more && !!highlight?.has(it.period.id);
          return (
            <li
              key={key}
              data-marker
              className="absolute"
              style={{
                insetInlineStart: unit.x0,
                top: it.row * LANE_ROW,
                width: unit.x1 - unit.x0,
                height: LANE_ROW,
              }}
            >
              <button
                type="button"
                className="group absolute inset-0"
                aria-label={name}
                title={name}
                onClick={() => {
                  const s = store.getState();
                  s.setPlaying(false);
                  s.setTime(timeOf(it.start));
                  if (it.kind === 'more') return;
                  const sel = it.period.select;
                  if (sel)
                    s.select(sel.kind, sel.id, {
                      from: 'lane',
                      ...(sel.linked?.length ? { linked: sel.linked } : {}),
                      ...(sel.polity !== undefined ? { polity: sel.polity } : {}),
                      ...(sel.kind === 'polity'
                        ? {}
                        : {
                            detail: {
                              name: it.period.name,
                              kind: sel.kind,
                              start: it.period.start,
                              end: it.period.end,
                              ...(sel.certainty ? { certainty: sel.certainty } : {}),
                              note: it.period.note ?? null,
                            },
                          }),
                    });
                }}
                data-period={more ? undefined : it.period.id}
                data-note={!more && it.period.note ? '' : undefined}
                data-period-more={more ? it.periods.length : undefined}
                data-start-range={late === undefined ? undefined : ''}
                data-end-range={endEarly === undefined ? undefined : ''}
                data-highlight={lit ? '' : undefined}
                data-form={more ? undefined : it.period.form}
                data-row={it.row}
              >
                {x.label ? (
                  <span
                    className="t-caption absolute top-0 leading-[17px] whitespace-nowrap text-(--fg) group-hover:text-(--accent-strong)"
                    style={{ insetInlineStart: off }}
                    lang={!more && locale === 'ar' && !it.period.name.ar ? 'en' : undefined}
                    data-lane-label
                    data-row={it.row}
                    aria-hidden="true"
                  >
                    {x.text}
                  </span>
                ) : null}
                {(() => {
                  // Cultures: a thinner, hatched band (peoples, not a state); periods: thin and
                  // solid; states and empires (and every other lane's bands): the full band.
                  const form = more ? undefined : it.period.form;
                  const thin = form === 'culture' || form === 'period';
                  return (
                    <span
                      aria-hidden="true"
                      className={`fx-band absolute border-x border-obsidian opacity-90 group-hover:opacity-100 ${thin ? 'h-[3px]' : 'h-1.5'} ${more ? 'bg-[repeating-linear-gradient(90deg,currentColor_0_3px,transparent_3px_5px)]' : form === 'culture' ? 'bg-[repeating-linear-gradient(135deg,currentColor_0_2px,transparent_2px_4px)]' : ''}`}
                      style={{
                        insetInlineStart: off,
                        width: x.m1 - x.m0,
                        top: thin ? MARK_TOP + 1.5 : MARK_TOP,
                        ...(more || form === 'culture' ? { color } : { backgroundColor: color }),
                      }}
                      data-band-mark={form ?? 'band'}
                    />
                  );
                })()}
                {lit ? (
                  <span
                    aria-hidden="true"
                    className="absolute rounded-sm outline-2 outline-gold-bright"
                    style={{
                      insetInlineStart: off - 2,
                      width: x.m1 - x.m0 + 4,
                      top: MARK_TOP - 2,
                      height: 10,
                    }}
                  />
                ) : null}
                {x.v < x.m1 ? (
                  <span
                    aria-hidden="true"
                    data-end-range-mark
                    className="absolute h-1.5 border-e border-obsidian bg-obsidian"
                    style={{
                      insetInlineStart: off + x.v - x.m0,
                      width: x.m1 - x.v,
                      top: MARK_TOP,
                      color,
                    }}
                  >
                    <span className="absolute inset-0 bg-[repeating-linear-gradient(90deg,currentColor_0_2px,transparent_2px_5px)]" />
                  </span>
                ) : null}
                {x.u > x.m0 ? (
                  // The start range: the band's colour striped over the dark, so it reads as
                  // "began somewhere in here" rather than a firm start.
                  <span
                    aria-hidden="true"
                    data-start-range-mark
                    className="absolute h-1.5 border-s border-obsidian bg-obsidian"
                    style={{ insetInlineStart: off, width: x.u - x.m0, top: MARK_TOP, color }}
                  >
                    <span className="absolute inset-0 bg-[repeating-linear-gradient(90deg,currentColor_0_2px,transparent_2px_5px)]" />
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
});
