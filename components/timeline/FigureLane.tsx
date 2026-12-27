'use client';

import { useTranslations } from 'next-intl';
import { memo, useMemo } from 'react';
import { useLifeRange } from '@/components/chronicle/cards';
import { useOpenFigure } from '@/components/figures/useOpenFigure';
import type { Locale } from '@/i18n/routing';
import { useChronicleData } from '@/lib/chronicle/useChronicleData';
import type { Figure } from '@/lib/data/schema';
import { colors } from '@/lib/design/tokens';
import { honorificFor } from '@/lib/figures/honorific';
import { prophetLane, rulerLane, stackLabels, type LaneItem } from '@/lib/figures/keyFigures';
import { useMapMeta } from '@/lib/map/useMapMeta';
import { useAtlas } from '@/lib/store/provider';
import { formatTime } from '@/lib/time/format';
import { toPosition } from '@/lib/time/scale';
import { hitGroups } from '@/lib/time/hitGroups';
import { toViewFraction, type View } from '@/lib/time/view';
import { LaneGroup } from './LaneGroup';

/** Row height in px: a 17px text line over a mark line. */
export const LANE_ROW = 24;
export const LANE_ROWS = { prophets: 2, rulers: 3 } as const;
const MARK_TOP = 18;
const LABEL_PAD = 4;

const yearPos = (y: number) => toPosition({ kind: 'year', year: y });

/** What the Rulers lane shows: the selected polity, Muslim rulers (Islamic focus) or all. */
export function useRulerLaneTitle(locale: Locale): string {
  const t = useTranslations('figures.lanes');
  const polity = useAtlas((s) => s.polity);
  const focus = useAtlas((s) => s.focus);
  const meta = useMapMeta();
  if (polity) {
    const p = meta?.polities[polity];
    const name = p ? ((locale === 'ar' ? p[1] : null) ?? p[0]) : polity;
    return t('rulersOf', { polity: name });
  }
  return focus === 'islam' ? t('rulersIslam') : t('rulers');
}

/**
 * A timeline lane of people: Prophets (a line from birth to death; filled dots = attested
 * dates, hollow = traditional) or Rulers (one bar per reign, in the polity's colour). Labels
 * stack on 2–3 rows and never overlap (lib/figures/keyFigures.ts `stackLabels`); a label
 * that does not fit is dropped and its mark keeps the name for screen readers and on hover.
 * Choosing one moves time to its start and opens the person (profile, polity, capital).
 */
export const FigureLane = memo(function FigureLane({
  kind,
  view,
  width,
  locale,
  measure,
  onZoomTo,
}: {
  kind: 'prophets' | 'rulers';
  view: View;
  width: number;
  locale: Locale;
  measure: (text: string) => number;
  /** Zoom the timeline to [from, to] (positions 0..1): used by grouped narrow items. */
  onZoomTo?: (from: number, to: number) => void;
}) {
  const t = useTranslations('figures.lanes');
  const tc = useTranslations('chronicle');
  const tRoot = useTranslations();
  const data = useChronicleData();
  const polity = useAtlas((s) => s.polity);
  const focus = useAtlas((s) => s.focus);
  const meta = useMapMeta();
  const open = useOpenFigure();
  const rows = LANE_ROWS[kind];

  const byId = useMemo(() => new Map((data?.figures ?? []).map((f) => [f.id, f])), [data]);
  const lane = useMemo(() => {
    if (!data) return null;
    if (kind === 'prophets') return prophetLane(data.figures);
    return { items: rulerLane(data.figures, { polity, focus }), undated: 0 };
  }, [data, kind, polity, focus]);

  const life = useLifeRange();
  // Prophets carry their life range in the label ("Muhammad ﷺ · c. 570–632 CE").
  const label = (f: Figure) => {
    const h = honorificFor(f);
    const name = `${f.name[locale]}${h ? ` ${tc(`honorific.${h}`)}` : ''}`;
    return kind === 'prophets' ? `${name} · ${life(f, locale)}` : name;
  };

  const placed = useMemo(() => {
    if (!lane || width <= 0) return [];
    const xs = lane.items.flatMap((it) => {
      const f = byId.get(it.figureId);
      if (!f) return [];
      const a = toViewFraction(view, yearPos(it.start)) * width;
      const z = toViewFraction(view, yearPos(it.end)) * width;
      if (z < 0 || a > width) return [];
      const m0 = Math.max(0, a);
      const m1 = Math.min(width, Math.max(z, a + 3));
      const text = label(f);
      const lw = Math.ceil(measure(text)) + LABEL_PAD;
      // Keep the label inside the track: near the end it moves back towards the start.
      const lx = Math.max(0, Math.min(m0, width - lw));
      return [{ it, f, text, m0, m1, lx, lw, a, z }];
    });
    const stack = stackLabels(
      xs.map((x) => ({
        id: x.it.id,
        x0: Math.min(x.lx, x.m0),
        x1: x.m1,
        labelWidth: x.lx + x.lw - Math.min(x.lx, x.m0),
      })),
      rows,
    );
    const stacked = xs.map((x) => {
      const st = stack.get(x.it.id)!;
      return {
        ...x,
        ...st,
        x0: st.label ? Math.min(x.lx, x.m0) : x.m0,
        x1: st.label ? Math.max(x.lx + x.lw, x.m1) : x.m1,
      };
    });
    // Every button at least 24px wide; narrow neighbours share a group button.
    return hitGroups(stacked, width);
    // label() depends on locale and messages only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lane, byId, view, width, measure, rows, locale]);

  const describe = (it: LaneItem, text: string) => {
    // Prophets' labels already carry the life range.
    const span =
      kind === 'prophets'
        ? null
        : `${formatTime({ kind: 'year', year: it.start }, locale)} – ${formatTime({ kind: 'year', year: it.end }, locale)}`;
    const how = kind === 'prophets' ? (it.attested ? t('attested') : t('traditional')) : null;
    const where =
      kind === 'rulers' && it.polityId
        ? (() => {
            const p = meta?.polities[it.polityId];
            return p ? ((locale === 'ar' ? p[1] : null) ?? p[0]) : null;
          })()
        : null;
    return [text, where, span, how].filter(Boolean).join(', ');
  };

  const title = kind === 'prophets' ? t('prophets') : null;
  const empty = lane && !placed.length;

  return (
    <div className="relative" data-testid={`lane-${kind}`}>
      {empty ? (
        // One line inside the lane (it never runs into the next lane on a narrow screen).
        <p
          className="t-caption absolute inset-x-1 top-1 truncate text-(--fg-muted)"
          title={`${tRoot('noData')} ${kind === 'prophets' ? t('noProphets') : t('noRulers')}`}
        >
          {tRoot('noData')} {kind === 'prophets' ? t('noProphets') : t('noRulers')}
        </p>
      ) : null}
      <ul
        className="relative h-full overflow-hidden"
        aria-label={title ?? undefined}
        data-undated={lane?.undated ?? 0}
      >
        {placed.map((unit) => {
          if (unit.items.length > 1)
            return (
              <LaneGroup
                key={`group-${unit.items.map((x) => x.it.id).join('-')}`}
                unit={{
                  ...unit,
                  items: unit.items.map((x) => ({
                    ...x,
                    id: x.it.figureId,
                    color:
                      kind === 'rulers' && x.it.polityId
                        ? colors[meta?.polities[x.it.polityId]?.[2] ?? 'gold']
                        : colors.goldBright,
                    name: describe(x.it, x.text),
                    p0: yearPos(x.it.start),
                    p1: yearPos(x.it.end),
                  })),
                }}
                rowHeight={LANE_ROW}
                markTop={MARK_TOP}
                locale={locale}
                onZoomTo={onZoomTo}
              />
            );
          const p = unit.items[0]!;
          const color =
            kind === 'rulers' && p.it.polityId
              ? colors[meta?.polities[p.it.polityId]?.[2] ?? 'gold']
              : colors.goldBright;
          const top = p.row * LANE_ROW;
          const name = describe(p.it, p.text);
          const x0 = unit.x0;
          const x1 = unit.x1;
          return (
            <li
              key={p.it.id}
              data-marker
              className="absolute"
              style={{ insetInlineStart: x0, top, width: x1 - x0, height: LANE_ROW }}
            >
              <button
                type="button"
                className="group absolute inset-0"
                aria-label={name}
                title={p.label ? undefined : name}
                onClick={() => open(p.f, p.it.start)}
                data-lane-item={p.it.figureId}
              >
                {p.label ? (
                  <span
                    className="t-caption absolute top-0 leading-[17px] whitespace-nowrap text-(--fg) group-hover:text-(--accent-strong)"
                    style={{ insetInlineStart: p.lx - x0 }}
                    data-lane-label
                    data-row={p.row}
                    aria-hidden="true"
                  >
                    {p.text}
                  </span>
                ) : null}
                {kind === 'rulers' ? (
                  <span
                    aria-hidden="true"
                    className="fx-band absolute h-1 opacity-90"
                    style={{
                      insetInlineStart: p.m0 - x0,
                      width: p.m1 - p.m0,
                      top: MARK_TOP,
                      backgroundColor: color,
                    }}
                  />
                ) : (
                  <>
                    <span
                      aria-hidden="true"
                      className="absolute h-px"
                      style={{
                        insetInlineStart: p.m0 - x0,
                        width: p.m1 - p.m0,
                        top: MARK_TOP + 3,
                        backgroundColor: color,
                      }}
                    />
                    {[p.a, p.z].map((x, i) =>
                      x >= 0 && x <= width ? (
                        <span
                          key={i}
                          aria-hidden="true"
                          data-attested={p.it.attested ? 'true' : 'false'}
                          className="fx-tick absolute size-2 -translate-x-1/2 rounded-full border rtl:translate-x-1/2"
                          style={{
                            insetInlineStart: x - x0,
                            top: MARK_TOP - 0.5,
                            borderColor: color,
                            backgroundColor: p.it.attested ? color : colors.obsidian,
                          }}
                        />
                      ) : null,
                    )}
                  </>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
});
