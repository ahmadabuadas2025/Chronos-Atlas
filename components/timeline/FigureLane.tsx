'use client';

import { useTranslations } from 'next-intl';
import { memo, useMemo } from 'react';
import { useLifeRange } from '@/components/chronicle/cards';
import { useDatingText } from '@/components/figures/dating';
import { useOpenFigure } from '@/components/figures/useOpenFigure';
import type { Locale } from '@/i18n/routing';
import { useChronicleData } from '@/lib/chronicle/useChronicleData';
import type { Figure } from '@/lib/data/schema';
import { colors } from '@/lib/design/tokens';
import { honorificFor } from '@/lib/figures/honorific';
import {
  prophetLane,
  rulerLane,
  stackLabels,
  type LaneItem,
  type OrderBand,
} from '@/lib/figures/keyFigures';
import { useMapMeta } from '@/lib/map/useMapMeta';
import { useAtlas } from '@/lib/store/provider';
import { formatTime } from '@/lib/time/format';
import { MIN_YEAR, PRESENT_YEAR } from '@/lib/time/types';
import { toPosition } from '@/lib/time/scale';
import { hitGroups } from '@/lib/time/hitGroups';
import { toViewFraction, type View } from '@/lib/time/view';
import { LaneGroup } from './LaneGroup';

/** Row height in px: a 17px text line over a mark line. */
export const LANE_ROW = 24;
export const LANE_ROWS = { prophets: 3, rulers: 3 } as const;
const MARK_TOP = 18;
/** Top padding of the first label row: half of Amiri's 27 px box over the 17 px line, + 1. */
const FIRST_ROW_PAD = 6;
const LABEL_PAD = 4;
/** Spacing of traditional dots that share a midpoint (px, ≥ the 24px target size). */
const FAN = 26;

/** A calendar year's position; before 5000 BCE (Ādam opens the lane there) as years ago. */
const yearPos = (y: number) =>
  toPosition(
    y < MIN_YEAR ? { kind: 'ago', yearsAgo: PRESENT_YEAR - y - 1 } : { kind: 'year', year: y },
  );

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
  earliest,
}: {
  kind: 'prophets' | 'rulers';
  /** Calendar year the earliest culture or civilization band starts: Ādam opens the lane before it. */
  earliest?: number | null;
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
  const sacredNotes = useMemo(
    () =>
      new Map(
        (data?.sacred ?? []).flatMap((e) => (e.note ? [[e.figure_id, e.note] as const] : [])),
      ),
    [data],
  );
  const lane = useMemo(() => {
    if (!data) return null;
    if (kind === 'prophets') return prophetLane(data.figures, data.sacred ?? [], earliest);
    return { items: rulerLane(data.figures, { polity, focus }), undated: 0, bands: [] };
  }, [data, kind, polity, focus, earliest]);

  const life = useLifeRange();
  const dating = useDatingText();
  const nameOf = (f: Figure) => {
    const h = honorificFor(f);
    return `${f.name[locale]}${h ? ` ${tc(`honorific.${h}`)}` : ''}`;
  };
  // Prophets carry their dates in the label ("Muhammad ﷺ · c. 570–632 CE", "Mūsā · c. 1592
  // BCE – 1201 BCE"); order-only prophets their name alone.
  const label = (f: Figure, it?: LaneItem) => {
    const name = nameOf(f);
    if (kind !== 'prophets') return name;
    if (it?.tier === 'order') return name;
    // Ādam: no date anywhere, the owner's wording instead.
    if (it?.tier === 'first') return `${name} · ${t('firstHuman')}`;
    if (it?.tier === 'traditional' && f.dating_range)
      return `${name} · ${dating.range(f.dating_range, locale)}`;
    return `${name} · ${life(f, locale)}`;
  };
  const bandLabel = (b: OrderBand) => {
    if (b.kind === 'first') return t('orderBandFirst');
    if (b.kind === 'between') return t('orderBandBetween');
    const first = lane?.items.find((x) => x.tier !== 'order' && x.tier !== 'first');
    const f = first ? byId.get(first.figureId) : undefined;
    // The name alone (no honorific): it names a stretch of time, not the person.
    return f ? t('orderBandBefore', { name: f.name[locale] }) : t('orderBandBetween');
  };

  const placed = useMemo(() => {
    if (!lane || width <= 0) return [];
    // Traditional ranges are chosen by their midpoint dot (the faint band behind is not a
    // button, or overlapping ranges would merge into one bar). Prophets sharing a midpoint
    // (the patriarchs, all "2nd millennium BCE") fan out FAN px apart around it, in order.
    const fan = new Map<number, string[]>();
    for (const it of lane.items)
      if (it.tier === 'traditional' && it.mid !== undefined)
        fan.set(it.mid, [...(fan.get(it.mid) ?? []), it.id]);
    const xs = lane.items.flatMap((it) => {
      const f = byId.get(it.figureId);
      if (!f) return [];
      const ra = toViewFraction(view, yearPos(it.start)) * width;
      const rz = toViewFraction(view, yearPos(it.end)) * width;
      let a = ra;
      let z = rz;
      let mid: number | null = null;
      if (it.tier === 'traditional' && it.mid !== undefined) {
        const same = fan.get(it.mid)!;
        const k = same.indexOf(it.id);
        mid = toViewFraction(view, yearPos(it.mid)) * width + (k - (same.length - 1) / 2) * FAN;
        a = z = mid;
      }
      if (z < 0 || a > width) return [];
      const m0 = Math.max(0, a);
      const m1 = Math.min(width, Math.max(z, a + 3));
      const text = label(f, it);
      const lw = Math.ceil(measure(text)) + LABEL_PAD;
      // Keep the label inside the track: near the end it moves back towards the start.
      const lx = Math.max(0, Math.min(m0, width - lw));
      return [{ it, f, text, m0, m1, lx, lw, a, z, mid, ra, rz }];
    });
    // Order-only bands: their labels take part in the stacking (a row they label is not
    // used by a name above them), the dashed band itself is drawn behind the marks.
    const bs = (lane.bands ?? []).flatMap((b) => {
      const a = toViewFraction(view, yearPos(b.start)) * width;
      const z = toViewFraction(view, yearPos(b.end)) * width;
      if (z < 0 || a > width) return [];
      const text = bandLabel(b);
      const lw = Math.ceil(measure(text)) + LABEL_PAD;
      const m0 = Math.max(0, a);
      const m1 = Math.min(width, z);
      return [{ b, text, m0, m1, lx: Math.max(0, Math.min(m0, width - lw)), lw }];
    });
    const stack = stackLabels(
      [
        ...bs.map((x) => ({
          id: x.b.id,
          x0: x.lx,
          x1: x.lx + x.lw,
          labelWidth: x.lw,
        })),
        ...xs.map((x) => ({
          id: x.it.id,
          x0: Math.min(x.lx, x.m0),
          x1: x.m1,
          labelWidth: x.lx + x.lw - Math.min(x.lx, x.m0),
        })),
      ],
      rows,
    );
    const bandUnits = bs.map((x) => ({ ...x, ...stack.get(x.b.id)! }));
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
    return { units: hitGroups(stacked, width), bandUnits };
    // label() depends on locale and messages only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lane, byId, view, width, measure, rows, locale]);

  const describe = (it: LaneItem, text: string) => {
    if (kind === 'prophets') {
      const f = byId.get(it.figureId);
      // The sacred entry's note (Nūḥ: ten qurūn after Ādam, hadith of Abū Umāmah).
      const note = sacredNotes.get(it.figureId);
      const withNote = (s: string) => (note ? `${s} ${note[locale]}` : s);
      if (it.tier === 'first') return withNote(`${text}. ${t('firstNote')}`);
      if (it.tier === 'order') return withNote(`${text}, ${t('tierOrder')}. ${t('orderOnlyNote')}`);
      if (it.tier === 'traditional' && f?.dating_range)
        return `${text}, ${t('tierTraditional')}. ${dating.detail(
          f.dating_range,
          locale,
          (id: string) => {
            const g = byId.get(id);
            return g ? nameOf(g) : id;
          },
        )}`;
      return `${text}, ${t('attested')}`;
    }
    const span = `${formatTime({ kind: 'year', year: it.start }, locale)} – ${formatTime({ kind: 'year', year: it.end }, locale)}`;
    const how = null;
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
  const units = Array.isArray(placed) ? placed : placed.units;
  const bandUnits = Array.isArray(placed) ? [] : placed.bandUnits;
  const empty = lane && !units.length;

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
        {bandUnits.map((x) => (
          <li
            key={x.b.id}
            className="pointer-events-none absolute inset-y-0"
            style={{ insetInlineStart: x.m0, width: Math.max(2, x.m1 - x.m0) }}
            data-order-band={x.b.kind}
            data-members={x.b.members.join(' ')}
            title={`${x.text}. ${t('orderOnlyNote')}`}
          >
            <span
              aria-hidden="true"
              className="absolute inset-x-0 border-y border-dashed border-gold/60 bg-gold/5"
              style={{ top: MARK_TOP - 5, bottom: 2 }}
            />
            {x.label ? (
              <span
                className="t-caption absolute leading-[17px] whitespace-nowrap text-(--fg-muted)"
                // Arabic marks (madda, shadda, hamza) rise above this 17 px line: Amiri's box is
                // 1.8em = 27 px. The first row gets FIRST_ROW_PAD so the lane's top edge never
                // cuts them (e2e/prophets.spec.ts measures it); the last row fits as is.
                style={{
                  insetInlineStart: x.lx - x.m0,
                  top: x.row ? x.row * LANE_ROW : FIRST_ROW_PAD,
                }}
                data-lane-label
                data-row={x.row}
              >
                {x.text}
              </span>
            ) : (
              <span className="sr-only">{x.text}</span>
            )}
          </li>
        ))}
        {units.map((unit) => {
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
                    // Traditional ranges: the midpoint (the band is drawn apart).
                    p0: yearPos(x.it.mid ?? x.it.start),
                    p1: yearPos(x.it.mid ?? x.it.end),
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
                title={p.label && kind !== 'prophets' ? undefined : name}
                onClick={() =>
                  // Order only: no date to move to. Traditional: the middle of the range.
                  p.it.tier === 'order' || p.it.tier === 'first'
                    ? open(p.f, undefined, 'lane')
                    : open(p.f, p.it.mid ?? p.it.start, 'lane')
                }
                data-tier={p.it.tier}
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
                ) : p.it.tier === 'traditional' ? (
                  <>
                    {/* Faint band for the range, hollow dot at its midpoint. */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute h-1.5 opacity-25"
                      style={{
                        insetInlineStart: Math.max(0, p.ra) - x0,
                        width: Math.max(2, Math.min(width, p.rz) - Math.max(0, p.ra)),
                        top: MARK_TOP + 0.5,
                        backgroundColor: color,
                      }}
                      data-range-band
                    />
                    {p.mid !== null && p.mid >= 0 && p.mid <= width ? (
                      <span
                        aria-hidden="true"
                        data-attested="false"
                        className="fx-tick absolute size-2 -translate-x-1/2 rounded-full border rtl:translate-x-1/2"
                        style={{
                          insetInlineStart: p.mid - x0,
                          top: MARK_TOP - 0.5,
                          borderColor: color,
                          backgroundColor: colors.obsidian,
                        }}
                      />
                    ) : null}
                  </>
                ) : p.it.tier === 'order' || p.it.tier === 'first' ? (
                  <span
                    aria-hidden="true"
                    data-attested="false"
                    className="fx-tick absolute size-2 -translate-x-1/2 rounded-full border border-dashed rtl:translate-x-1/2"
                    style={{
                      insetInlineStart: p.a - x0,
                      top: MARK_TOP - 0.5,
                      borderColor: color,
                      backgroundColor: colors.obsidian,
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

/**
 * Key to the Prophets lane (one wrapping line under the lanes): filled = historical, hollow +
 * band = traditional range, dashed band = order only. Shown only when the lane has prophets.
 */
export function ProphetLegend() {
  const t = useTranslations('figures.lanes');
  const data = useChronicleData();
  if (!data?.figures.some((f) => f.kind === 'prophet')) return null;
  const dot = 'inline-block size-2 rounded-full border border-gold-bright align-middle';
  return (
    <p
      className="t-caption mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-(--fg-muted)"
      data-testid="prophet-legend"
      aria-label={t('legendLabel')}
    >
      <span className="font-semibold">{t('prophets')}:</span>
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className={`${dot} bg-gold-bright`} />
        {t('legendHistorical')}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className="relative inline-block h-2 w-5 align-middle">
          <span className="absolute inset-y-0.5 inset-x-0 bg-gold-bright opacity-30" />
          <span className={`${dot} absolute start-1.5 top-0 bg-obsidian`} />
        </span>
        {t('legendTraditional')}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className="inline-block h-2.5 w-5 border-y border-dashed border-gold/60 bg-gold/5 align-middle"
        />
        {t('legendOrder')}
      </span>
    </p>
  );
}
