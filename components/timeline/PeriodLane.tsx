'use client';

import { useTranslations } from 'next-intl';
import { memo, useMemo } from 'react';
import type { Locale } from '@/i18n/routing';
import { useCountry } from '@/lib/country/context';
import { colors } from '@/lib/design/tokens';
import { stackLabels } from '@/lib/figures/keyFigures';
import { useMapMeta } from '@/lib/map/useMapMeta';
import { useAtlasStoreApi } from '@/lib/store/provider';
import { formatTime } from '@/lib/time/format';
import { toPosition } from '@/lib/time/scale';
import { toViewFraction, type View } from '@/lib/time/view';
import { LANE_ROW } from './FigureLane';

export const PERIOD_ROWS = 3;
const MARK_TOP = 17;
const LABEL_PAD = 4;
const yearPos = (y: number) => toPosition({ kind: 'year', year: y });

/**
 * Country view: the country's ruling periods on the timeline's own scale (Egypt has 49), one
 * band per period in the polity's colour. Labels stack on three rows and never overlap
 * (`stackLabels`, as the people lanes); a period whose label does not fit keeps its band,
 * focusable and named. Choosing one moves time to its start.
 */
export const PeriodLane = memo(function PeriodLane({
  view,
  width,
  locale,
  measure,
}: {
  view: View;
  width: number;
  locale: Locale;
  measure: (text: string) => number;
}) {
  const t = useTranslations('country');
  const tRoot = useTranslations();
  const country = useCountry();
  const meta = useMapMeta();
  const store = useAtlasStoreApi();

  const placed = useMemo(() => {
    if (!country || width <= 0) return [];
    const xs = country.periods.flatMap((p) => {
      const a = toViewFraction(view, yearPos(p.start)) * width;
      const z = toViewFraction(view, yearPos(p.end)) * width;
      if (z < 0 || a > width) return [];
      const m0 = Math.max(0, a);
      const m1 = Math.min(width, Math.max(z, a + 3));
      const text = (locale === 'ar' ? p.name.ar : null) ?? p.name.en;
      const lw = Math.ceil(measure(text)) + LABEL_PAD;
      const lx = Math.max(0, Math.min(m0, width - lw));
      return [{ p, text, m0, m1, lx, lw }];
    });
    const stack = stackLabels(
      xs.map((x) => ({
        id: x.p.id,
        x0: Math.min(x.lx, x.m0),
        x1: x.m1,
        labelWidth: x.lx + x.lw - Math.min(x.lx, x.m0),
      })),
      PERIOD_ROWS,
    );
    return xs.map((x) => ({ ...x, ...stack.get(x.p.id)! }));
  }, [country, view, width, measure, locale]);

  if (!country) return null;
  return (
    <div className="relative" data-testid="lane-periods">
      {!placed.length ? (
        <p className="t-caption absolute start-1 top-1 text-(--fg-muted)">
          {tRoot('noData')} {t('noPeriods')}
        </p>
      ) : null}
      <ul className="relative h-full overflow-hidden" aria-label={t('periods')}>
        {placed.map((x) => {
          const color = x.p.polity
            ? colors[meta?.polities[x.p.polity]?.[2] ?? 'bronze']
            : colors.bronze;
          const span = `${formatTime({ kind: 'year', year: x.p.start }, locale)} – ${formatTime({ kind: 'year', year: x.p.end }, locale)}`;
          const name = `${x.text}, ${span}`;
          const x0 = x.label ? Math.min(x.lx, x.m0) : x.m0;
          const x1 = x.label ? Math.max(x.lx + x.lw, x.m1) : Math.max(x.m1, x.m0 + 12);
          return (
            <li
              key={x.p.id}
              data-marker
              className="absolute"
              style={{
                insetInlineStart: x0,
                top: x.row * LANE_ROW,
                width: x1 - x0,
                height: LANE_ROW,
              }}
            >
              <button
                type="button"
                className="group absolute inset-0"
                aria-label={name}
                title={x.label ? span : name}
                onClick={() => {
                  const s = store.getState();
                  s.setPlaying(false);
                  s.setTime({ kind: 'year', year: x.p.start });
                }}
                data-period={x.p.id}
              >
                {x.label ? (
                  <span
                    className="t-caption absolute top-0 leading-[17px] whitespace-nowrap text-(--fg) group-hover:text-(--accent-strong)"
                    style={{ insetInlineStart: x.lx - x0 }}
                    lang={locale === 'ar' && !x.p.name.ar ? 'en' : undefined}
                    data-lane-label
                    data-row={x.row}
                    aria-hidden="true"
                  >
                    {x.text}
                  </span>
                ) : null}
                <span
                  aria-hidden="true"
                  className="absolute h-1.5 border-x border-obsidian opacity-90 group-hover:opacity-100"
                  style={{
                    insetInlineStart: x.m0 - x0,
                    width: x.m1 - x.m0,
                    top: MARK_TOP,
                    backgroundColor: color,
                  }}
                />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
});
