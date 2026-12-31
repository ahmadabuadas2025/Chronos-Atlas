'use client';

import { useTranslations } from 'next-intl';
import type { Locale } from '@/i18n/routing';
import type { SourceRef } from '@/lib/chronicle/select';
import type { Figure } from '@/lib/data/schema';
import { useDatingText } from './dating';
import { localizeDigits } from '@/lib/i18n/text';

/**
 * A prophet's dating tier in the Chronicle profile: historical, a traditional range with each
 * source's view (tradition, years, the source and where in it, its own words), or order only;
 * then the traditional locations with their basis and certainty.
 */
export function ProphetDating({
  figure,
  locale,
  sources,
  nameOf,
}: {
  figure: Figure;
  locale: Locale;
  sources: ReadonlyMap<string, SourceRef>;
  nameOf: (id: string) => string;
}) {
  const t = useTranslations('figures.dating');
  const dating = useDatingText();
  const r = figure.dating_range;
  const tier =
    figure.dating === 'unknown'
      ? 'unknown'
      : r
        ? 'traditional'
        : figure.born || figure.died
          ? 'historical'
          : null;
  const sourceTitle = (id: string) => sources.get(id)?.title ?? id;
  return (
    <div className="t-body-sm mt-3" data-testid="prophet-dating" data-tier={tier ?? 'none'}>
      {tier ? (
        <p>
          <span className="text-(--fg-muted)">{t('tier')}: </span>
          {t(`tiers.${tier}`)}
          {r ? (
            <>
              {' — '}
              <bdi>{dating.range(r, locale)}</bdi>
            </>
          ) : null}
        </p>
      ) : null}
      {r?.via ? (
        <p className="t-caption mt-1 text-(--fg-muted)">
          {dating.via(r, nameOf)} ({sourceTitle(r.via.source_id)},{' '}
          <bdi>{localizeDigits(r.via.locator, locale)}</bdi>)
        </p>
      ) : null}
      {r && r.views.length ? (
        <>
          <p className="t-caption mt-1 text-(--fg-muted)">{t('views')}:</p>
          <ul className="t-caption ms-4 list-disc" data-testid="dating-views">
            {dating.views(r, locale).map(({ tradition, span, view }) => (
              <li
                key={`${view.tradition}-${view.start}-${view.end}`}
                data-tradition={view.tradition}
              >
                {tradition}: <bdi>{span}</bdi>. <q lang="en">{view.quote}</q> (
                {sourceTitle(view.source_id)}, <bdi>{localizeDigits(view.locator, locale)}</bdi>)
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {r?.note ? <p className="t-caption mt-1 text-(--fg-muted)">{r.note[locale]}</p> : null}
      {figure.traditional_places.length ? (
        <>
          <p className="t-caption mt-2 text-(--fg-muted)">{t('places')}:</p>
          <ul className="t-caption ms-4 list-disc" data-testid="prophet-places">
            {figure.traditional_places.map((p) => (
              <li key={p.id} data-certainty={p.certainty}>
                {p.name[locale]} ({t(`certainty.${p.certainty}`)}
                {p.quran_refs.length ? (
                  <>
                    , <bdi dir="ltr">{localizeDigits(p.quran_refs.join(', '), locale)}</bdi>
                  </>
                ) : null}
                {p.locator ? (
                  <>
                    , {sourceTitle(p.source_id)} <bdi>{localizeDigits(p.locator, locale)}</bdi>
                  </>
                ) : null}
                ){p.note ? ` ${p.note[locale]}` : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
