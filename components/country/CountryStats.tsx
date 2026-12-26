'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { formatPopulation, PlaceName } from '@/components/map/WorldMap';
import type { Locale } from '@/i18n/routing';
import { useCountry } from '@/lib/country/context';
import { rulingPeriods, shareAt } from '@/lib/country/logic';
import { capitalsAt, populationAt, rulersAt } from '@/lib/map/meta';
import { useMapMeta } from '@/lib/map/useMapMeta';
import { useAtlas } from '@/lib/store/provider';
import { formatTime } from '@/lib/time/format';
import { formatNumber } from '@/lib/i18n/text';

/**
 * Country view stat cards: ruler, capital, ruling polity, population of the modern territory
 * (OWID estimate, never interpolated) and official language (Wikidata P37 of the ruling
 * polity). Each shows [NO DATA] when there is nothing sourced.
 */
export function CountryStats() {
  const locale = useLocale() as Locale;
  const country = useCountry();
  const meta = useMapMeta();
  const view = useAtlas((s) => s.mapView);
  const year = view?.year ?? null;
  const shown = view?.shown;
  // Same rule as the map's gold fill: the largest share of the country now, main first.
  const now = useMemo(
    () =>
      country && year !== null
        ? rulingPeriods(country.periods, year, new Map((shown ?? []).map((p) => [p.p, p.a])))
        : [],
    [country, year, shown],
  );
  const ruling = now[0] ?? null;
  const t = useTranslations('country.stats');
  const ts = useTranslations('stats');
  const tRoot = useTranslations();
  if (!country) return null;
  // Fixed height, text clamped: what the cards say never changes the size of the map below.
  const item = 'min-w-0 overflow-hidden border border-(--line) bg-panel px-3 py-1.5';
  const none = <p className="t-body-sm text-(--fg-muted)">{tRoot('noData')}</p>;
  const polity = ruling?.polity && meta ? meta.polities[ruling.polity] : undefined;
  const rulers =
    ruling?.polity && meta && year !== null ? rulersAt(meta.reigns, ruling.polity, year) : [];
  const capitals = polity && year !== null ? capitalsAt(polity, year) : [];
  const pop = year === null ? null : populationAt(country.population, year);

  const card = (key: string, label: string, body: React.ReactNode) => (
    <li className={item} data-testid={`country-stat-${key}`}>
      <p className="t-caption text-(--fg-muted)">{label}</p>
      {body}
    </li>
  );

  return (
    <ul
      aria-label={ts('label')}
      // Arabic: rows of three Amiri lines at line-height 1.8 (label, value, note), so no line is
      // cut through its vowel marks; still a fixed height per locale.
      className="mx-4 mt-3 grid h-[11.5rem] grid-cols-2 gap-2 overflow-hidden sm:h-[7.5rem] sm:grid-cols-3 lg:h-[4.75rem] lg:grid-cols-5 [&_p]:line-clamp-1 [&:lang(ar)]:h-[19.375rem] [&:lang(ar)]:auto-rows-[6.125rem] sm:[&:lang(ar)]:h-[12.75rem] lg:[&:lang(ar)]:h-[6.125rem]"
      data-testid="country-stats"
    >
      {card(
        'ruler',
        t('ruler'),
        rulers.length ? (
          <p className="t-body-sm text-(--fg)">
            {rulers.map((r, i) => (
              <span key={`${r[0]}-${r[3]}`}>
                {i ? ' · ' : null}
                <PlaceName en={r[0]} ar={r[1]} locale={locale} />
              </span>
            ))}
          </p>
        ) : (
          none
        ),
      )}
      {card(
        'capital',
        t('capital'),
        capitals.length ? (
          <p className="t-body-sm text-(--fg)">
            {capitals.map((c, i) => (
              <span key={`${c[0]}-${c[4]}`}>
                {i ? ' · ' : null}
                <PlaceName en={c[0]} ar={c[1]} locale={locale} />
              </span>
            ))}
          </p>
        ) : (
          none
        ),
      )}
      {card(
        'polity',
        t('polity'),
        ruling ? (
          <>
            <PlaceName
              en={ruling.name.en}
              ar={ruling.name.ar}
              locale={locale}
              className="t-body-sm block truncate text-(--fg)"
            />
            <p className="t-caption text-(--fg-muted)">
              <bdi>
                {formatTime({ kind: 'year', year: ruling.start }, locale)} –{' '}
                {formatTime({ kind: 'year', year: ruling.end }, locale)}
              </bdi>{' '}
              ·{' '}
              {t('share', { pct: formatNumber(Math.round(shareAt(ruling, year!) * 100), locale) })}
              {now.length > 1 ? (
                <> · {t('others', { count: formatNumber(now.length - 1, locale) })}</>
              ) : null}
            </p>
          </>
        ) : (
          none
        ),
      )}
      {card(
        'population',
        t('population'),
        pop ? (
          <>
            <p className="t-body-sm text-(--fg)">{formatPopulation(pop[1], locale, ts)}</p>
            <p className="t-caption text-(--fg-muted)">
              {t('populationNote', {
                year: formatTime({ kind: 'year', year: pop[0] }, locale),
                source:
                  pop[0] < 1800
                    ? 'HYDE 3.3 / OWID'
                    : pop[0] < 1950
                      ? 'Gapminder / OWID'
                      : 'UN WPP / OWID',
              })}
            </p>
          </>
        ) : (
          none
        ),
      )}
      {card(
        'language',
        t('language'),
        ruling?.languages.length ? (
          <>
            <p className="t-body-sm text-(--fg)">
              {ruling.languages.map((l, i) => (
                <span key={l.qid}>
                  {i ? ' · ' : null}
                  <PlaceName en={l.name.en} ar={l.name.ar} locale={locale} />
                </span>
              ))}
            </p>
            <p className="t-caption text-(--fg-muted)">{t('languageNote')}</p>
          </>
        ) : (
          none
        ),
      )}
    </ul>
  );
}
