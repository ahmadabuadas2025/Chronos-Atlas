'use client';

import { useLocale, useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/routing';
import { CertaintyBadge } from '@/components/ui/CertaintyBadge';
import { formatList, formatNumber } from '@/lib/i18n/text';
import { capitalsAt, rulersAt } from '@/lib/map/meta';
import { useMapMeta } from '@/lib/map/useMapMeta';
import { certaintyOf } from '@/lib/map/view';
import { useAtlas } from '@/lib/store/provider';
import { formatTime } from '@/lib/time/format';
import { PlaceName } from './WorldMap';

/** The Chronicle sidebar's selected-polity card (click a polity on the map). */
export function PolityPanel() {
  const locale = useLocale() as Locale;
  const t = useTranslations('map');
  const tRoot = useTranslations();
  const meta = useMapMeta();
  const polity = useAtlas((s) => s.polity);
  const view = useAtlas((s) => s.mapView);
  const clearSelection = useAtlas((s) => s.clearSelection);
  if (!polity || !meta) return null;
  const p = meta.polities[polity];
  if (!p) return null;
  const year = view?.year ?? null;
  const snap = view?.shown.find((s) => s.p === polity);
  const rulers = year === null ? [] : rulersAt(meta.reigns, polity, year);
  const caps = year === null ? [] : capitalsAt(p, year);
  const y = (n: number) => formatTime({ kind: 'year', year: n }, locale);

  return (
    <section
      aria-labelledby="polity-panel-title"
      className="border border-(--line) p-4"
      data-testid="polity-panel"
    >
      <p className="t-label text-(--fg-muted)">{t('selected')}</p>
      <h3 id="polity-panel-title" className="t-display-md">
        <PlaceName en={p[0]} ar={p[1]} locale={locale} />
      </h3>
      {snap ? (
        <dl className="t-body-sm mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          <dt className="text-(--fg-muted)">{t('ruler')}</dt>
          <dd>
            {rulers.length
              ? formatList(
                  rulers.map((r) => (locale === 'ar' ? r[1] : r[0])),
                  locale,
                )
              : tRoot('noData')}
          </dd>
          <dt className="text-(--fg-muted)">{t('capital')}</dt>
          <dd>
            {caps.length ? (
              <PlaceName en={caps[0]![0]} ar={caps[0]![1]} locale={locale} />
            ) : (
              tRoot('noData')
            )}
          </dd>
          <dt className="text-(--fg-muted)">{t('area')}</dt>
          <dd>{t('areaValue', { n: formatNumber(Math.round(snap.a), locale) })}</dd>
          <dt className="text-(--fg-muted)">{t('borders')}</dt>
          <dd>
            <bdi>{y(snap.s)}</bdi> – <bdi>{y(snap.e)}</bdi>
          </dd>
          <dt className="text-(--fg-muted)">{t('certainty')}</dt>
          <dd>
            <CertaintyBadge level={certaintyOf(snap.c)} locale={locale} detailed />
          </dd>
        </dl>
      ) : (
        <p className="t-body-sm mt-2 text-(--fg-muted)">{t('notInForce')}</p>
      )}
      <p className="t-caption mt-3 text-(--fg-muted)">
        {t('source')}: {t('sourceBorders')}. {t('sourceWikidata')}.
      </p>
      <button
        type="button"
        onClick={() => clearSelection()}
        className="t-label mt-3 min-h-11 border border-(--control-line) px-3 hover:text-(--accent)"
      >
        {t('clear')}
      </button>
    </section>
  );
}
