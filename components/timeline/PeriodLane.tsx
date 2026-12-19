'use client';

import { useTranslations } from 'next-intl';
import { memo, useMemo } from 'react';
import type { Locale } from '@/i18n/routing';
import { useCountry } from '@/lib/country/context';
import { colors } from '@/lib/design/tokens';
import { packPeriods } from '@/lib/country/periodRows';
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
 * Country view: the country's ruling periods on the timeline's own scale, one band per period
 * in the polity's colour. Overlapping periods sit on parallel rows (at most three; beyond that
 * a "+N" group, lib/country/periodRows.ts). A label shows only where it fits before the next
 * band on its row, so labels never overlap; a period without one keeps its band, focusable
 * and named. Choosing one moves time to its start.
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

  const rows = useMemo(() => (country ? packPeriods(country.periods, PERIOD_ROWS) : []), [country]);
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
          ? t('more', { count: it.periods.length })
          : ((locale === 'ar' ? it.period.name.ar : null) ?? it.period.name.en);
      return [{ it, text, m0, m1, lw: Math.ceil(measure(text)) + LABEL_PAD }];
    });
    // A label starts at its band and shows only if it ends before the next band on its row.
    return xs.map((x, k) => {
      const next = xs.slice(k + 1).find((y) => y.it.row === x.it.row);
      const limit = Math.min(width, next ? next.m0 : width);
      return { ...x, label: x.m0 + x.lw <= limit };
    });
  }, [rows, view, width, measure, locale, t]);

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
          const { it } = x;
          const range = (a: number, b: number) =>
            `${formatTime({ kind: 'year', year: a }, locale)} – ${formatTime({ kind: 'year', year: b }, locale)}`;
          const span = range(it.start, it.end);
          const more = it.kind === 'more';
          const name = more
            ? t('moreLabel', {
                count: it.periods.length,
                names: it.periods
                  .map(
                    (p) =>
                      `${(locale === 'ar' ? p.name.ar : null) ?? p.name.en} (${range(p.start, p.end)})`,
                  )
                  .join('; '),
              })
            : `${x.text}, ${span}`;
          const color = more
            ? colors.bronze
            : it.period.polity
              ? colors[meta?.polities[it.period.polity]?.[2] ?? 'bronze']
              : colors.bronze;
          const x1 = Math.max(x.m1, x.m0 + 12, x.label ? x.m0 + x.lw : 0);
          const key = more ? `more-${it.start}` : it.period.id;
          return (
            <li
              key={key}
              data-marker
              className="absolute"
              style={{
                insetInlineStart: x.m0,
                top: it.row * LANE_ROW,
                width: x1 - x.m0,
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
                  s.setTime({ kind: 'year', year: it.start });
                }}
                data-period={more ? undefined : it.period.id}
                data-period-more={more ? it.periods.length : undefined}
                data-row={it.row}
              >
                {x.label ? (
                  <span
                    className="t-caption absolute top-0 start-0 leading-[17px] whitespace-nowrap text-(--fg) group-hover:text-(--accent-strong)"
                    lang={!more && locale === 'ar' && !it.period.name.ar ? 'en' : undefined}
                    data-lane-label
                    data-row={it.row}
                    aria-hidden="true"
                  >
                    {x.text}
                  </span>
                ) : null}
                <span
                  aria-hidden="true"
                  className={`absolute h-1.5 border-x border-obsidian opacity-90 group-hover:opacity-100 ${more ? 'bg-[repeating-linear-gradient(90deg,currentColor_0_3px,transparent_3px_5px)]' : ''}`}
                  style={{
                    insetInlineStart: 0,
                    width: x.m1 - x.m0,
                    top: MARK_TOP,
                    ...(more ? { color } : { backgroundColor: color }),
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
