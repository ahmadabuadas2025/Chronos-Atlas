'use client';

import { useTranslations } from 'next-intl';
import { memo, useMemo } from 'react';
import { useOpenEvent } from '@/components/events/useOpenEvent';
import type { Locale } from '@/i18n/routing';
import { EVENT_TOPIC_COLORS, colors } from '@/lib/design/tokens';
import { tiersForSpan } from '@/lib/events/century';
import type { EventIndexEntry } from '@/lib/events/types';
import { useEventIndex } from '@/lib/events/useCenturyEvents';
import { stackLabels } from '@/lib/figures/keyFigures';
import { useAtlas } from '@/lib/store/provider';
import { formatTime } from '@/lib/time/format';
import { hitGroups } from '@/lib/time/hitGroups';
import { fromPosition, toPosition } from '@/lib/time/scale';
import { toViewFraction, type View } from '@/lib/time/view';
import { LaneGroup } from './LaneGroup';

export const EVENT_ROW = 24;
export const EVENT_ROWS = 3;
const MARK_TOP = 18;
const LABEL_PAD = 4;
/** Room a group's "+N" takes on the label line (px). */
const COUNT_WIDTH = 24;
/** Dot diameter by tier (px): the century's top ten largest. */
const DOT = { 1: 10, 2: 8, 3: 6 } as const;

const yearPos = (y: number) => toPosition({ kind: 'year', year: y });
const yearAt = (p: number) => {
  const t = fromPosition(p);
  return t.kind === 'year' ? t.year : null;
};

/**
 * The Events lane: the ranked events (light index, /api/events/index) as dots coloured by
 * topic and sized by tier; developments (dated ranges) as thin bars. What shows follows the
 * zoom (lib/events/century.ts `tiersForSpan`): tier 1 on the whole timeline, tiers 1–2 over a
 * few centuries, all within a century. Labels stack on three rows and never overlap; narrow
 * neighbours share a group button (24 px targets). Choosing one opens it (one selection).
 */
export const EventLane = memo(function EventLane({
  view,
  width,
  locale,
  measure,
  onZoomTo,
}: {
  view: View;
  width: number;
  locale: Locale;
  measure: (text: string) => number;
  onZoomTo?: (from: number, to: number) => void;
}) {
  const t = useTranslations('events');
  const index = useEventIndex();
  const open = useOpenEvent();
  const hijri = useAtlas((s) => s.focus === 'islam');

  // Years in view (the recorded-history part of it).
  const a = yearAt(Math.max(view.start, 0.3001)) ?? -5000;
  const z = yearAt(view.end) ?? 2026;
  const maxTier = tiersForSpan(Math.max(1, z - a));

  const units = useMemo(() => {
    if (!index || width <= 0) return [];
    const xs = index.flatMap((e) => {
      if (e.tier > maxTier) return [];
      const ra = toViewFraction(view, yearPos(e.start)) * width;
      const rz = toViewFraction(view, yearPos(e.end)) * width;
      if (rz < -8 || ra > width + 8) return [];
      const dev = e.type === 'dev' && rz - ra > 4;
      const c = dev ? null : (ra + rz) / 2;
      const d = DOT[e.tier];
      const m0 = Math.max(0, dev ? ra : c! - d / 2);
      const m1 = Math.min(width, dev ? rz : c! + d / 2);
      const text = e.title[locale] ?? e.title.en;
      const lw = Math.ceil(measure(text)) + LABEL_PAD;
      const lx = Math.max(0, Math.min(m0, width - lw));
      return [{ e, text, m0, m1, lx, lw, dev, c }];
    });
    // Higher tiers claim rows first: sort by tier, then by position (stackLabels is greedy).
    const order = [...xs].sort((p, q) => p.e.tier - q.e.tier || p.m0 - q.m0);
    const stack = stackLabels(
      order.map((x) => ({
        id: x.e.id,
        x0: Math.min(x.lx, x.m0),
        x1: x.m1,
        labelWidth: x.lx + x.lw - Math.min(x.lx, x.m0),
      })),
      EVENT_ROWS,
    );
    const stacked = xs.map((x) => {
      const st = stack.get(x.e.id)!;
      return {
        ...x,
        ...st,
        x0: st.label ? Math.min(x.lx, x.m0) : x.m0,
        x1: st.label ? Math.max(x.lx + x.lw, x.m1) : x.m1,
      };
    });
    const units = hitGroups(stacked, width);
    // A group's "+N" sits on the label line: hide it where a label on its row covers it.
    const labels = stacked.filter((x) => x.label).map((x) => [x.row, x.lx, x.lx + x.lw] as const);
    return units.map((u) => ({
      ...u,
      countHidden: labels.some(([r, a, z]) => r === u.row && a < u.x0 + COUNT_WIDTH && z > u.x0),
    }));
  }, [index, view, width, locale, measure, maxTier]);

  const describe = (e: EventIndexEntry, text: string) => {
    const when =
      e.start === e.end
        ? formatTime({ kind: 'year', year: e.start }, locale, { hijri })
        : `${formatTime({ kind: 'year', year: e.start }, locale, { hijri })} – ${formatTime({ kind: 'year', year: e.end }, locale, { hijri })}`;
    return [text, when, e.topic ? t(`topics.${e.topic}`) : null].filter(Boolean).join(', ');
  };
  const colorOf = (e: EventIndexEntry) =>
    e.topic ? EVENT_TOPIC_COLORS[e.topic] : colors.goldBright;

  return (
    <div className="relative h-full" data-testid="lane-events" data-max-tier={maxTier}>
      {index && !units.length ? (
        <p className="t-caption truncate pt-1 text-(--fg-muted)">{t('noneInView')}</p>
      ) : null}
      <ul className="relative h-full overflow-hidden" aria-label={t('lane')}>
        {units.map((unit) => {
          if (unit.items.length > 1)
            return (
              <LaneGroup
                key={`g-${unit.items.map((x) => x.e.id).join('-')}`}
                unit={{
                  ...unit,
                  items: unit.items.map((x) => ({
                    ...x,
                    id: x.e.id,
                    color: colorOf(x.e),
                    name: describe(x.e, x.text),
                    p0: yearPos(x.e.start),
                    p1: yearPos(x.e.end),
                  })),
                }}
                rowHeight={EVENT_ROW}
                markTop={MARK_TOP}
                countHidden={unit.countHidden}
                locale={locale}
                onZoomTo={onZoomTo}
              />
            );
          const p = unit.items[0]!;
          const color = colorOf(p.e);
          const d = DOT[p.e.tier];
          return (
            <li
              key={p.e.id}
              data-marker
              className="absolute"
              style={{
                insetInlineStart: unit.x0,
                top: p.row * EVENT_ROW,
                width: unit.x1 - unit.x0,
                height: EVENT_ROW,
              }}
            >
              <button
                type="button"
                className="group absolute inset-0"
                aria-label={describe(p.e, p.text)}
                title={describe(p.e, p.text)}
                onClick={() => open({ id: p.e.id, start: p.e.start }, 'lane')}
                data-event={p.e.id}
                data-tier={p.e.tier}
                data-topic={p.e.topic ?? undefined}
              >
                {p.label ? (
                  <span
                    className="t-caption absolute top-0 leading-[17px] whitespace-nowrap text-(--fg) group-hover:text-(--accent-strong)"
                    style={{ insetInlineStart: p.lx - unit.x0 }}
                    data-lane-label
                    data-row={p.row}
                    aria-hidden="true"
                  >
                    {p.text}
                  </span>
                ) : null}
                {p.dev ? (
                  <span
                    aria-hidden="true"
                    className="fx-band absolute h-[3px] opacity-80"
                    style={{
                      insetInlineStart: p.m0 - unit.x0,
                      width: p.m1 - p.m0,
                      top: MARK_TOP + 1,
                      backgroundColor: color,
                    }}
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="fx-tick absolute rounded-full border border-obsidian"
                    style={{
                      insetInlineStart: p.m0 - unit.x0,
                      width: d,
                      height: d,
                      top: MARK_TOP + 2.5 - d / 2,
                      backgroundColor: color,
                    }}
                  />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
});
